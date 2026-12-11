import { createHash, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { inTransaction } from '@/shared/lib/database';
import {
  allows,
  recordOf,
  statusOf,
  type Issue,
  type IssueEvent,
  type IssueEventKind,
  type IssuePhoto,
} from '../model/issue';
import { readStrokes, writeStrokes, type MarkInk, type PhotoMark } from '../model/photo-mark';
import type { ChangeInput, ReportInput } from '../model/report-form';

/**
 * The obra's incidencias in the local SQLite database (DEC-018, until apiRose has them): each one,
 * its history and the photos of every record, the original file with its SHA-256 and a small copy
 * for lists, and the marks notes left on those photos (DEC-035). Records are only added
 * (docs/product/02-dominio.md): triggers refuse to change or delete any row, and a record whose id
 * was already stored is stored once.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS evidence_issues (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  number INTEGER NOT NULL,
  title TEXT NOT NULL,
  place TEXT NOT NULL,
  kind TEXT NOT NULL,
  priority TEXT NOT NULL,
  activity_program TEXT,
  activity_name TEXT,
  assignee TEXT,
  due_on TEXT,
  UNIQUE (project_id, number)
);
CREATE TABLE IF NOT EXISTS evidence_events (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES evidence_issues (id),
  position INTEGER NOT NULL,
  kind TEXT NOT NULL,
  note TEXT,
  device TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  accuracy REAL,
  captured_at TEXT NOT NULL,
  received_at TEXT NOT NULL,
  UNIQUE (issue_id, position)
);
CREATE TABLE IF NOT EXISTS evidence_photos (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES evidence_events (id),
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  taken_at TEXT,
  taken_latitude REAL,
  taken_longitude REAL,
  received_at TEXT NOT NULL,
  data BLOB NOT NULL,
  mini BLOB
);
CREATE TABLE IF NOT EXISTS evidence_marks (
  event_id TEXT PRIMARY KEY REFERENCES evidence_events (id),
  photo_id TEXT NOT NULL REFERENCES evidence_photos (id),
  ink TEXT NOT NULL,
  aspect REAL NOT NULL,
  strokes TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS evidence_issues_project ON evidence_issues (project_id);
CREATE INDEX IF NOT EXISTS evidence_events_issue ON evidence_events (issue_id);
CREATE INDEX IF NOT EXISTS evidence_photos_event ON evidence_photos (event_id);
CREATE INDEX IF NOT EXISTS evidence_marks_photo ON evidence_marks (photo_id);
${['evidence_issues', 'evidence_events', 'evidence_photos', 'evidence_marks']
  .map(
    (table) => `
CREATE TRIGGER IF NOT EXISTS ${table}_no_update BEFORE UPDATE ON ${table}
BEGIN SELECT RAISE(ABORT, 'evidence records are only added'); END;
CREATE TRIGGER IF NOT EXISTS ${table}_no_delete BEFORE DELETE ON ${table}
BEGIN SELECT RAISE(ABORT, 'evidence records are only added'); END;`,
  )
  .join('\n')}`;

const prepared = new WeakSet<DatabaseSync>();

function ready(database: DatabaseSync): DatabaseSync {
  if (!prepared.has(database)) {
    database.exec(SCHEMA);
    prepared.add(database);
  }
  return database;
}

/** A photo as it is stored: its bytes, its small copy and what its EXIF says. */
export type StoredPhoto = {
  name: string;
  type: string;
  bytes: Uint8Array;
  mini: Uint8Array | null;
  takenAt: string | null;
  takenWhere: { latitude: number; longitude: number } | null;
};

/** What every stored record adds to what was sent: the device, the server's clock, the photos. */
type Received = { device: string; receivedAt: string; photos: StoredPhoto[] };

/** The obra a record is stored under: bound by the route, never read from the form. */
type InObra = { projectId: string };

export type NewReport = Omit<ReportInput, 'photos' | 'model'> & Received & InObra;
export type NewChange = Omit<ChangeInput, 'photos' | 'model'> & Received & InObra;

/** An incidencia stored or changed: which, and its number in the obra. */
export type Stored = { id: string; number: number };

/**
 * Why a change was not made: no such incidencia in the obra, not from the state it is in, or a mark
 * on a photo that is not the incidencia's.
 */
export type Refusal = 'not-found' | 'not-allowed' | 'not-its-photo';

type Row = Record<string, unknown>;

const text = (row: Row, key: string): string => String(row[key] ?? '');
const optionalText = (row: Row, key: string): string | null =>
  row[key] === null || row[key] === undefined ? null : String(row[key]);
const optionalNumber = (row: Row, key: string): number | null =>
  typeof row[key] === 'number' ? (row[key] as number) : null;

type EventRecord = {
  id: string;
  issueId: string;
  kind: IssueEventKind;
  stamp: Omit<NewChange, 'projectId' | 'issueId' | 'change' | 'id' | 'mark'>;
};

function insertPhotos(database: DatabaseSync, eventId: string, received: Received): void {
  const insert = database.prepare(
    `INSERT INTO evidence_photos (id, event_id, position, name, type, size, sha256, taken_at,
       taken_latitude, taken_longitude, received_at, data, mini)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  received.photos.forEach((photo, position) => {
    const sha256 = createHash('sha256').update(photo.bytes).digest('hex');
    insert.run(
      randomUUID(),
      eventId,
      position,
      photo.name,
      photo.type,
      photo.bytes.byteLength,
      sha256,
      photo.takenAt,
      photo.takenWhere?.latitude ?? null,
      photo.takenWhere?.longitude ?? null,
      received.receivedAt,
      photo.bytes,
      photo.mini,
    );
  });
}

function insertEvent(database: DatabaseSync, record: EventRecord): void {
  const { stamp } = record;
  const position = database
    .prepare('SELECT COUNT(*) AS n FROM evidence_events WHERE issue_id = ?')
    .get(record.issueId) as { n: number };
  database
    .prepare(
      `INSERT INTO evidence_events (id, issue_id, position, kind, note, device, latitude,
         longitude, accuracy, captured_at, received_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      record.id,
      record.issueId,
      position.n,
      record.kind,
      stamp.note,
      stamp.device,
      stamp.fix?.latitude ?? null,
      stamp.fix?.longitude ?? null,
      stamp.fix?.accuracy ?? null,
      stamp.capturedAt,
      stamp.receivedAt,
    );
  insertPhotos(database, record.id, stamp);
}

/** Whether the photo came with a record of the incidencia: the only photos its marks may be on. */
function photoOfIssue(database: DatabaseSync, photoId: string, issueId: string): boolean {
  const row = database
    .prepare(
      `SELECT 1 FROM evidence_photos p JOIN evidence_events e ON e.id = p.event_id
       WHERE p.id = ? AND e.issue_id = ?`,
    )
    .get(photoId, issueId);
  return row !== undefined;
}

function insertMark(database: DatabaseSync, eventId: string, mark: PhotoMark): void {
  database
    .prepare(
      'INSERT INTO evidence_marks (event_id, photo_id, ink, aspect, strokes) VALUES (?, ?, ?, ?, ?)',
    )
    .run(eventId, mark.photoId, mark.ink, mark.aspect, writeStrokes(mark.strokes));
}

function storedIssue(database: DatabaseSync, projectId: string, id: string): Stored | null {
  const row = database
    .prepare('SELECT id, number FROM evidence_issues WHERE id = ? AND project_id = ?')
    .get(id, projectId) as { id: string; number: number } | undefined;
  return row ? { id: row.id, number: row.number } : null;
}

/**
 * Stores a report as the obra's next incidencia, with its first record (its comments as the
 * record's note) and its photos, all of it or none. A report whose id is already stored is not
 * stored again: the one stored answers.
 */
export function insertReport(database: DatabaseSync, report: NewReport): Stored | Refusal {
  return inTransaction(ready(database), () => {
    const known = database
      .prepare('SELECT project_id FROM evidence_issues WHERE id = ?')
      .get(report.id);
    if (known) return storedIssue(database, report.projectId, report.id) ?? 'not-found';
    const { next } = database
      .prepare(
        'SELECT COALESCE(MAX(number), 0) + 1 AS next FROM evidence_issues WHERE project_id = ?',
      )
      .get(report.projectId) as { next: number };
    database
      .prepare(
        `INSERT INTO evidence_issues (id, project_id, number, title, place, kind, priority,
           activity_program, activity_name, assignee, due_on)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        report.id,
        report.projectId,
        next,
        report.title,
        report.place,
        report.kind,
        report.priority,
        report.activity?.program ?? null,
        report.activity?.name ?? null,
        report.assignee,
        report.dueOn,
      );
    insertEvent(database, {
      id: randomUUID(),
      issueId: report.id,
      kind: 'reported',
      stamp: report,
    });
    return { id: report.id, number: next };
  });
}

/**
 * Adds a change of state to an incidencia's history, if its state allows it: attended or closed
 * while open, closed while attended, reopened once closed; or a note, in any state, with its mark
 * if it was left on one of the incidencia's photos. A record whose id is already stored is not
 * stored again.
 */
export function appendChange(database: DatabaseSync, change: NewChange): Stored | Refusal {
  return inTransaction(ready(database), () => {
    const issue = storedIssue(database, change.projectId, change.issueId);
    if (!issue) return 'not-found';
    const repeated = database
      .prepare('SELECT 1 FROM evidence_events WHERE id = ? AND issue_id = ?')
      .get(change.id, change.issueId);
    if (repeated) return issue;
    const kinds = database
      .prepare('SELECT kind FROM evidence_events WHERE issue_id = ? ORDER BY position')
      .all(change.issueId) as { kind: IssueEventKind }[];
    if (!allows(statusOf(kinds), change.change)) return 'not-allowed';
    const { mark } = change;
    if (mark && !photoOfIssue(database, mark.photoId, change.issueId)) return 'not-its-photo';
    insertEvent(database, {
      id: change.id,
      issueId: change.issueId,
      kind: recordOf(change.change),
      stamp: change,
    });
    if (mark) insertMark(database, change.id, mark);
    return issue;
  });
}

function photoOf(row: Row): IssuePhoto {
  const latitude = optionalNumber(row, 'taken_latitude');
  const longitude = optionalNumber(row, 'taken_longitude');
  return {
    id: text(row, 'id'),
    name: text(row, 'name'),
    type: text(row, 'type'),
    size: Number(row.size ?? 0),
    sha256: text(row, 'sha256'),
    takenAt: optionalText(row, 'taken_at'),
    takenWhere: latitude !== null && longitude !== null ? { latitude, longitude } : null,
    hasMini: Number(row.has_mini ?? 0) === 1,
  };
}

/** A mark as stored, if its strokes still read as strokes. */
function markOf(row: Row): PhotoMark | null {
  const strokes = readStrokes(text(row, 'strokes'));
  if (!strokes) return null;
  return {
    photoId: text(row, 'photo_id'),
    ink: text(row, 'ink') as MarkInk,
    aspect: Number(row.aspect ?? 1),
    strokes,
  };
}

function eventOf(row: Row, photos: IssuePhoto[], mark: PhotoMark | null): IssueEvent {
  const latitude = optionalNumber(row, 'latitude');
  const longitude = optionalNumber(row, 'longitude');
  const accuracy = optionalNumber(row, 'accuracy');
  const fixed = latitude !== null && longitude !== null && accuracy !== null;
  return {
    id: text(row, 'id'),
    kind: text(row, 'kind') as IssueEventKind,
    note: optionalText(row, 'note'),
    device: text(row, 'device'),
    fix: fixed ? { latitude, longitude, accuracy } : null,
    capturedAt: text(row, 'captured_at'),
    receivedAt: text(row, 'received_at'),
    photos,
    mark,
  };
}

function issueOf(row: Row, events: IssueEvent[]): Issue {
  const program = optionalText(row, 'activity_program');
  const name = optionalText(row, 'activity_name');
  return {
    id: text(row, 'id'),
    number: Number(row.number ?? 0),
    title: text(row, 'title'),
    place: text(row, 'place'),
    kind: text(row, 'kind') as Issue['kind'],
    priority: text(row, 'priority') as Issue['priority'],
    activity: program && name ? { program, name } : null,
    assignee: optionalText(row, 'assignee'),
    dueOn: optionalText(row, 'due_on'),
    status: statusOf(events),
    events,
  };
}

/** Groups rows by one of their columns, keeping their order. */
function groupBy(rows: Row[], key: string): Map<string, Row[]> {
  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const id = text(row, key);
    groups.set(id, [...(groups.get(id) ?? []), row]);
  }
  return groups;
}

/**
 * The obra's incidencias with their history, their photos' data (without the photos' bytes) and
 * their notes' marks.
 */
export function listIssues(database: DatabaseSync, projectId: string): Issue[] {
  const issues = ready(database)
    .prepare('SELECT * FROM evidence_issues WHERE project_id = ? ORDER BY number')
    .all(projectId) as Row[];
  const events = database
    .prepare(
      `SELECT e.* FROM evidence_events e JOIN evidence_issues i ON i.id = e.issue_id
       WHERE i.project_id = ? ORDER BY e.issue_id, e.position`,
    )
    .all(projectId) as Row[];
  const photos = database
    .prepare(
      `SELECT p.id, p.event_id, p.name, p.type, p.size, p.sha256, p.taken_at, p.taken_latitude,
         p.taken_longitude, p.mini IS NOT NULL AS has_mini
       FROM evidence_photos p JOIN evidence_events e ON e.id = p.event_id
       JOIN evidence_issues i ON i.id = e.issue_id
       WHERE i.project_id = ? ORDER BY p.event_id, p.position`,
    )
    .all(projectId) as Row[];
  const marks = database
    .prepare(
      `SELECT m.event_id, m.photo_id, m.ink, m.aspect, m.strokes FROM evidence_marks m
       JOIN evidence_events e ON e.id = m.event_id JOIN evidence_issues i ON i.id = e.issue_id
       WHERE i.project_id = ?`,
    )
    .all(projectId) as Row[];
  const photosByEvent = groupBy(photos, 'event_id');
  const eventsByIssue = groupBy(events, 'issue_id');
  const markByEvent = new Map(marks.map((mark) => [text(mark, 'event_id'), markOf(mark)]));
  const recordOfRow = (event: Row) => {
    const id = text(event, 'id');
    return eventOf(event, (photosByEvent.get(id) ?? []).map(photoOf), markByEvent.get(id) ?? null);
  };
  return issues.map((issue) =>
    issueOf(issue, (eventsByIssue.get(text(issue, 'id')) ?? []).map(recordOfRow)),
  );
}

/** A photo's bytes, or its small copy (the original when it has none), with its type. */
export function selectPhoto(
  database: DatabaseSync,
  id: string,
  variant: 'original' | 'mini',
): { type: string; bytes: Uint8Array } | null {
  const row = ready(database)
    .prepare('SELECT type, data, mini FROM evidence_photos WHERE id = ?')
    .get(id) as { type: string; data: Uint8Array; mini: Uint8Array | null } | undefined;
  if (!row) return null;
  if (variant === 'mini' && row.mini) return { type: 'image/jpeg', bytes: row.mini };
  return { type: row.type, bytes: row.data };
}
