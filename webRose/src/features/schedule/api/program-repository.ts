import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { inTransaction } from '@/shared/lib/database';
import type {
  ProgramActivity,
  ProgramCheck,
  ProgramRevision,
  ProgramSummary,
  RevisionStatus,
  RevisionSummary,
  WorkProgram,
} from '../model/program';
import { ready, REVISION_COLUMNS } from './program-schema';

export { FIRST_PROGRAM_NAME } from './program-schema';

/**
 * The obra's programs and their revisions in the local SQLite database (temporary, until apiRose
 * has the endpoint). An obra holds several independent programs (DEC-020), each with a name unique
 * in the obra; every upload is a revision of one, with the original file and its SHA-256, and
 * enters as a draft or in force (DEC-027). The life-cycle changes are in program-lifecycle.ts.
 */

/** An uploaded program file, read and checked, ready to be stored as a revision. */
export type ProgramUpload = {
  fileName: string;
  fileBytes: Uint8Array;
  check: ProgramCheck;
  program: WorkProgram;
};

/** Why a change was not made; the server actions say it in words. */
export type Refusal =
  /** The program is not one of the obra's. */
  | 'not-found'
  /** The program is closed: it takes no more revisions or changes. */
  | 'closed'
  | 'name-taken'
  /** A revision cannot be put in force without a start date. */
  | 'no-date'
  /** Replacing the revision in force needs a reason. */
  | 'no-reason'
  | 'no-draft'
  /** A program that was ever in force is closed, never deleted. */
  | 'was-in-force'
  /** Only a program that was in force is closed; a draft is deleted. */
  | 'not-in-force'
  /** A program with a draft pending is not closed until the draft is activated or discarded. */
  | 'has-draft';

/** A revision stored: its program, its number and where it stands. */
export type Saved = { programId: string; revision: number; status: RevisionStatus };

type Row = Record<string, unknown>;

const text = (row: Row, key: string): string => String(row[key] ?? '');
const optionalText = (row: Row, key: string): string | null =>
  row[key] === null || row[key] === undefined ? null : String(row[key]);
const numeric = (row: Row, key: string): number => Number(row[key] ?? 0);
const optionalNumber = (row: Row, key: string): number | null =>
  row[key] === null || row[key] === undefined ? null : Number(row[key]);
const json = <T>(row: Row, key: string): T => JSON.parse(text(row, key)) as T;

/** A program id from the outside world as SQLite's integer key; `null` when it cannot be one. */
function programKey(programId: string): number | null {
  const key = Number(programId);
  return /^\d+$/.test(programId) && Number.isSafeInteger(key) ? key : null;
}

/** One of the obra's programs, by its id; `null` when it is not the obra's. */
export function programRow(
  database: DatabaseSync,
  projectId: string,
  programId: string,
): { key: number; closed: boolean } | null {
  const key = programKey(programId);
  if (key === null) return null;
  const row = database
    .prepare('SELECT closed_at FROM schedule_programs WHERE id = ? AND project_id = ?')
    .get(key, projectId);
  return row ? { key, closed: row.closed_at !== null } : null;
}

/** The program's revision with that status (in force or draft: there is one at most). */
export function revisionWith(
  database: DatabaseSync,
  programKey: number,
  status: 'vigente' | 'borrador',
): { id: number; revision: number; startsOn: string | null } | null {
  const row = database
    .prepare(
      'SELECT id, revision, starts_on FROM schedule_program_revisions WHERE program_id = ? AND status = ?',
    )
    .get(programKey, status);
  return row
    ? {
        id: numeric(row, 'id'),
        revision: numeric(row, 'revision'),
        startsOn: optionalText(row, 'starts_on'),
      }
    : null;
}

/** Deletes revisions, with their activities, that match `where` (a condition on `id`). */
export function deleteRevisions(database: DatabaseSync, where: string, value: number) {
  database
    .prepare(
      `DELETE FROM schedule_program_activities WHERE revision_id IN
         (SELECT id FROM schedule_program_revisions WHERE ${where})`,
    )
    .run(value);
  database.prepare(`DELETE FROM schedule_program_revisions WHERE ${where}`).run(value);
}

/** The revision in force, if any, becomes an earlier one: a new one is about to replace it. */
export function retireInForce(database: DatabaseSync, programKey: number) {
  database
    .prepare(
      "UPDATE schedule_program_revisions SET status = 'anterior' WHERE program_id = ? AND status = 'vigente'",
    )
    .run(programKey);
}

/** Why a revision cannot be put in force: no start date, or no reason to replace the one in force. */
export function activationRefusal(
  startsOn: string | null,
  replacing: boolean,
  reason: string | null,
): Refusal | null {
  if (!startsOn) return 'no-date';
  return replacing && !reason ? 'no-reason' : null;
}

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

type NewRevision = {
  key: number;
  revision: number;
  status: 'borrador' | 'vigente';
  reason: string | null;
};

function storeRevision(
  database: DatabaseSync,
  target: NewRevision,
  upload: ProgramUpload,
  importedAt: string,
) {
  const { calendar } = upload.program;
  const inserted = database
    .prepare(
      `INSERT INTO schedule_program_revisions (program_id, status, activated_at, reason, ${REVISION_COLUMNS})
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      target.key,
      target.status,
      target.status === 'vigente' ? importedAt : null,
      target.reason,
      target.revision,
      upload.fileName,
      createHash('sha256').update(upload.fileBytes).digest('hex'),
      upload.fileBytes,
      importedAt,
      calendar.startsOn,
      calendar.totalDays,
      JSON.stringify(calendar.periods),
      JSON.stringify(upload.program.warnings),
      JSON.stringify(upload.check),
    );
  insertActivities(database, Number(inserted.lastInsertRowid), upload.program.activities);
}

function stateOf(row: Row): ProgramSummary['state'] {
  if (row.closed_at !== null && row.closed_at !== undefined) return 'cerrado';
  return numeric(row, 'in_force') > 0 ? 'vigente' : 'borrador';
}

/**
 * The obra's programs, open ones first, each in the order it was created, with its state and its
 * latest revision.
 */
export function listPrograms(database: DatabaseSync, projectId: string): ProgramSummary[] {
  return ready(database)
    .prepare(
      `SELECT p.id, p.name, p.closed_at, p.closed_reason, MAX(r.revision) AS revision,
         MAX(r.imported_at) AS imported_at, SUM(r.status = 'vigente') AS in_force
       FROM schedule_programs p JOIN schedule_program_revisions r ON r.program_id = p.id
       WHERE p.project_id = ? GROUP BY p.id ORDER BY p.closed_at IS NOT NULL, p.id`,
    )
    .all(projectId)
    .map((row) => ({
      id: text(row, 'id'),
      name: text(row, 'name'),
      state: stateOf(row),
      closing: optionalText(row, 'closed_reason') as ProgramSummary['closing'],
      revision: numeric(row, 'revision'),
      importedAt: text(row, 'imported_at'),
    }));
}

const SUMMARY_COLUMNS = `r.id, r.revision, r.status, r.file_name, r.imported_at, r.starts_on,
  r.activated_at, r.reason, r.check_json`;

function summaryOf(row: Row): RevisionSummary {
  return {
    revision: numeric(row, 'revision'),
    status: text(row, 'status') as RevisionStatus,
    fileName: text(row, 'file_name'),
    importedAt: text(row, 'imported_at'),
    startsOn: optionalText(row, 'starts_on'),
    activatedAt: optionalText(row, 'activated_at'),
    reason: optionalText(row, 'reason'),
    check: json(row, 'check_json'),
  };
}

/** The revisions of one of the obra's programs, newest first; none when it is not the obra's. */
export function listRevisions(
  database: DatabaseSync,
  projectId: string,
  programId: string,
): RevisionSummary[] {
  const key = programKey(programId);
  if (key === null) return [];
  return ready(database)
    .prepare(
      `SELECT ${SUMMARY_COLUMNS}
       FROM schedule_programs p JOIN schedule_program_revisions r ON r.program_id = p.id
       WHERE p.id = ? AND p.project_id = ? ORDER BY r.revision DESC`,
    )
    .all(key, projectId)
    .map(summaryOf);
}

/** Whether the obra already has a program by that name, whatever its capitals. */
function nameTaken(database: DatabaseSync, projectId: string, name: string): boolean {
  const wanted = name.toLocaleLowerCase('es-MX');
  return database
    .prepare('SELECT name FROM schedule_programs WHERE project_id = ?')
    .all(projectId)
    .some((row) => text(row, 'name').toLocaleLowerCase('es-MX') === wanted);
}

/**
 * Creates a program in the obra from its first upload, as its revision 1: a draft, or in force
 * when `activate` (which needs a start date).
 */
export function insertProgram(
  database: DatabaseSync,
  input: { projectId: string; name: string; upload: ProgramUpload; activate: boolean },
  importedAt: string,
): Saved | Refusal {
  return inTransaction(ready(database), () => {
    if (input.activate && !input.upload.program.calendar.startsOn) return 'no-date';
    if (nameTaken(database, input.projectId, input.name)) return 'name-taken';
    const created = database
      .prepare('INSERT INTO schedule_programs (project_id, name, created_at) VALUES (?, ?, ?)')
      .run(input.projectId, input.name, importedAt);
    const key = Number(created.lastInsertRowid);
    const status = input.activate ? 'vigente' : 'borrador';
    storeRevision(database, { key, revision: 1, status, reason: null }, input.upload, importedAt);
    return { programId: String(key), revision: 1, status };
  });
}

type RevisionInput = {
  projectId: string;
  programId: string;
  upload: ProgramUpload;
  activate: boolean;
  /** Why it replaces the revision in force; needed to activate it over one. */
  reason: string | null;
};

/**
 * Stores an upload as the next revision of one of the obra's open programs, replacing its pending
 * draft if it has one. Activated, it needs a start date and, over a revision in force, a reason;
 * the one in force becomes an earlier revision.
 */
export function insertRevision(
  database: DatabaseSync,
  input: RevisionInput,
  importedAt: string,
): Saved | Refusal {
  return inTransaction(ready(database), () => {
    const program = programRow(database, input.projectId, input.programId);
    if (!program) return 'not-found';
    if (program.closed) return 'closed';
    const replacing = revisionWith(database, program.key, 'vigente') !== null;
    const { startsOn } = input.upload.program.calendar;
    const refusal = input.activate ? activationRefusal(startsOn, replacing, input.reason) : null;
    if (refusal) return refusal;
    deleteRevisions(database, "status = 'borrador' AND program_id = ?", program.key);
    const latest = database
      .prepare(
        'SELECT MAX(revision) AS revision FROM schedule_program_revisions WHERE program_id = ?',
      )
      .get(program.key);
    const revision = numeric(latest ?? {}, 'revision') + 1;
    if (input.activate) retireInForce(database, program.key);
    const status = input.activate ? 'vigente' : 'borrador';
    const reason = input.activate && replacing ? input.reason : null;
    storeRevision(
      database,
      { key: program.key, revision, status, reason },
      input.upload,
      importedAt,
    );
    return { programId: input.programId, revision, status };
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

function revisionFilter(which?: number | 'vigente'): string {
  if (which === undefined) return '';
  return which === 'vigente' ? "AND r.status = 'vigente'" : 'AND r.revision = ?';
}

/**
 * One revision of one of the obra's programs, whole: number `which`, or the one in force (`'vigente'`).
 * Without `which`, the one in force, or the draft while there is none. `null` when there is no such
 * revision or the program is not the obra's.
 */
export function selectRevision(
  database: DatabaseSync,
  projectId: string,
  programId: string,
  which?: number | 'vigente',
): ProgramRevision | null {
  const key = programKey(programId);
  if (key === null) return null;
  const filter = revisionFilter(which);
  const row: Row | undefined = ready(database)
    .prepare(
      `SELECT ${SUMMARY_COLUMNS}, r.total_days, r.periods_json, r.warnings_json
       FROM schedule_programs p JOIN schedule_program_revisions r ON r.program_id = p.id
       WHERE p.id = ? AND p.project_id = ? ${filter}
       ORDER BY r.status = 'vigente' DESC, r.revision DESC LIMIT 1`,
    )
    .get(...(typeof which === 'number' ? [key, projectId, which] : [key, projectId]));
  if (!row) return null;
  const activities = database
    .prepare('SELECT * FROM schedule_program_activities WHERE revision_id = ? ORDER BY position')
    .all(numeric(row, 'id'))
    .map(activityOf);
  const summary = summaryOf(row);
  return {
    ...summary,
    program: {
      calendar: {
        totalDays: numeric(row, 'total_days'),
        startsOn: summary.startsOn,
        dayKind: 'natural',
        periods: json(row, 'periods_json'),
      },
      activities,
      warnings: json(row, 'warnings_json'),
    },
  };
}
