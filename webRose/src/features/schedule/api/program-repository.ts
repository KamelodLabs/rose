import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { inTransaction } from '@/shared/lib/database';
import type { ProgramActivity, ProgramCheck, ProgramRevision, WorkProgram } from '../model/program';

/**
 * Program revisions in the local SQLite database (temporary, until apiRose has the endpoint).
 * Every upload is a new revision; the original file is kept with its SHA-256.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS schedule_program_revisions (
  id INTEGER PRIMARY KEY,
  project_id TEXT NOT NULL,
  revision INTEGER NOT NULL,
  file_name TEXT NOT NULL,
  file_sha256 TEXT NOT NULL,
  file_bytes BLOB NOT NULL,
  imported_at TEXT NOT NULL,
  starts_on TEXT,
  total_days INTEGER NOT NULL,
  periods_json TEXT NOT NULL,
  warnings_json TEXT NOT NULL,
  check_json TEXT NOT NULL,
  UNIQUE (project_id, revision)
);
CREATE TABLE IF NOT EXISTS schedule_program_activities (
  revision_id INTEGER NOT NULL REFERENCES schedule_program_revisions (id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  activity_id TEXT NOT NULL,
  code TEXT,
  name TEXT NOT NULL,
  parent_id TEXT,
  start_day INTEGER NOT NULL,
  duration_days REAL NOT NULL,
  float_days REAL,
  cost REAL,
  progress_json TEXT NOT NULL,
  predecessors_json TEXT NOT NULL,
  PRIMARY KEY (revision_id, activity_id)
);`;

const prepared = new WeakSet<DatabaseSync>();

function ready(database: DatabaseSync): DatabaseSync {
  if (!prepared.has(database)) {
    database.exec(SCHEMA);
    prepared.add(database);
  }
  return database;
}

export type NewRevision = {
  projectId: string;
  fileName: string;
  fileBytes: Uint8Array;
  check: ProgramCheck;
  program: WorkProgram;
};

type Row = Record<string, unknown>;

const text = (row: Row, key: string): string => String(row[key] ?? '');
const optionalText = (row: Row, key: string): string | null =>
  row[key] === null || row[key] === undefined ? null : String(row[key]);
const numeric = (row: Row, key: string): number => Number(row[key] ?? 0);
const optionalNumber = (row: Row, key: string): number | null =>
  row[key] === null || row[key] === undefined ? null : Number(row[key]);
const json = <T>(row: Row, key: string): T => JSON.parse(text(row, key)) as T;

function insertActivities(
  database: DatabaseSync,
  revisionId: number,
  activities: ProgramActivity[],
) {
  const statement = database.prepare(
    `INSERT INTO schedule_program_activities (revision_id, position, activity_id, code, name, parent_id,
       start_day, duration_days, float_days, cost, progress_json, predecessors_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  activities.forEach((activity, position) =>
    statement.run(
      revisionId,
      position,
      activity.id,
      activity.code,
      activity.name,
      activity.parentId,
      activity.startDay,
      activity.durationDays,
      activity.floatDays,
      activity.cost,
      JSON.stringify(activity.plannedProgress),
      JSON.stringify(activity.predecessors),
    ),
  );
}

/** Stores a new revision of the project's program and returns its number (1, 2, 3…). */
export function insertRevision(
  database: DatabaseSync,
  input: NewRevision,
  importedAt: string,
): number {
  return inTransaction(ready(database), () => {
    const latest = database
      .prepare(
        'SELECT MAX(revision) AS revision FROM schedule_program_revisions WHERE project_id = ?',
      )
      .get(input.projectId);
    const revision = Number(latest?.revision ?? 0) + 1;
    const { calendar } = input.program;
    const inserted = database
      .prepare(
        `INSERT INTO schedule_program_revisions (project_id, revision, file_name, file_sha256, file_bytes,
           imported_at, starts_on, total_days, periods_json, warnings_json, check_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.projectId,
        revision,
        input.fileName,
        createHash('sha256').update(input.fileBytes).digest('hex'),
        input.fileBytes,
        importedAt,
        calendar.startsOn,
        calendar.totalDays,
        JSON.stringify(calendar.periods),
        JSON.stringify(input.program.warnings),
        JSON.stringify(input.check),
      );
    insertActivities(database, Number(inserted.lastInsertRowid), input.program.activities);
    return revision;
  });
}

function activityOf(row: Row): ProgramActivity {
  return {
    id: text(row, 'activity_id'),
    code: optionalText(row, 'code'),
    name: text(row, 'name'),
    parentId: optionalText(row, 'parent_id'),
    startDay: numeric(row, 'start_day'),
    durationDays: numeric(row, 'duration_days'),
    floatDays: optionalNumber(row, 'float_days'),
    predecessors: json(row, 'predecessors_json'),
    cost: optionalNumber(row, 'cost'),
    plannedProgress: json(row, 'progress_json'),
  };
}

/** The project's latest program revision, or `null` before the first upload. */
export function selectLatestRevision(
  database: DatabaseSync,
  projectId: string,
): ProgramRevision | null {
  const row: Row | undefined = ready(database)
    .prepare(
      `SELECT id, revision, file_name, imported_at, starts_on, total_days, periods_json, warnings_json,
         check_json
       FROM schedule_program_revisions WHERE project_id = ? ORDER BY revision DESC LIMIT 1`,
    )
    .get(projectId);
  if (!row) return null;
  const activities = database
    .prepare('SELECT * FROM schedule_program_activities WHERE revision_id = ? ORDER BY position')
    .all(numeric(row, 'id'))
    .map(activityOf);
  return {
    revision: numeric(row, 'revision'),
    fileName: text(row, 'file_name'),
    importedAt: text(row, 'imported_at'),
    check: json(row, 'check_json'),
    program: {
      calendar: {
        totalDays: numeric(row, 'total_days'),
        startsOn: optionalText(row, 'starts_on'),
        dayKind: 'natural',
        periods: json(row, 'periods_json'),
      },
      activities,
      warnings: json(row, 'warnings_json'),
    },
  };
}
