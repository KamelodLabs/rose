import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { inTransaction } from '@/shared/lib/database';
import type {
  ProgramActivity,
  ProgramCheck,
  ProgramRevision,
  ProgramSummary,
  WorkProgram,
} from '../model/program';

/**
 * The obra's programs and their revisions in the local SQLite database (temporary, until apiRose
 * has the endpoint). An obra holds several independent programs (DEC-020), each with a name unique
 * in the obra; every upload is a new revision of one, with the original file and its SHA-256.
 */
function revisionsTable(name: string): string {
  return `CREATE TABLE IF NOT EXISTS ${name} (
  id INTEGER PRIMARY KEY,
  program_id INTEGER NOT NULL REFERENCES schedule_programs (id) ON DELETE CASCADE,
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
  UNIQUE (program_id, revision)
);`;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS schedule_programs (
  id INTEGER PRIMARY KEY,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (project_id, name)
);
${revisionsTable('schedule_program_revisions')}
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

/** The name the one program of an obra takes when a database from before DEC-020 is upgraded. */
export const FIRST_PROGRAM_NAME = 'Programa general';

const REVISION_COLUMNS = `revision, file_name, file_sha256, file_bytes, imported_at, starts_on,
  total_days, periods_json, warnings_json, check_json`;

/**
 * Before DEC-020 an obra had one program, its revisions keyed by the obra. Each obra's revisions
 * become those of one program, FIRST_PROGRAM_NAME, keeping their ids so the activities stay with
 * them. SQLite cannot drop the old UNIQUE (project_id, revision), so the table is rebuilt, with
 * foreign keys off so that dropping the old one does not take the activities with it.
 */
function upgradeFromOneProgram(database: DatabaseSync) {
  const legacy = database
    .prepare(
      "SELECT 1 FROM pragma_table_info('schedule_program_revisions') WHERE name = 'project_id'",
    )
    .get();
  if (!legacy) return;
  const enforced = database.prepare('PRAGMA foreign_keys').get()?.foreign_keys === 1;
  database.exec('PRAGMA foreign_keys = OFF');
  try {
    inTransaction(database, () =>
      database.exec(`
        INSERT INTO schedule_programs (project_id, name, created_at)
          SELECT project_id, '${FIRST_PROGRAM_NAME}', MIN(imported_at)
          FROM schedule_program_revisions GROUP BY project_id;
        ${revisionsTable('schedule_program_revisions_next')}
        INSERT INTO schedule_program_revisions_next (id, program_id, ${REVISION_COLUMNS})
          SELECT r.id, p.id, ${REVISION_COLUMNS}
          FROM schedule_program_revisions r JOIN schedule_programs p ON p.project_id = r.project_id;
        DROP TABLE schedule_program_revisions;
        ALTER TABLE schedule_program_revisions_next RENAME TO schedule_program_revisions;`),
    );
  } finally {
    if (enforced) database.exec('PRAGMA foreign_keys = ON');
  }
}

const prepared = new WeakSet<DatabaseSync>();

function ready(database: DatabaseSync): DatabaseSync {
  if (!prepared.has(database)) {
    database.exec(SCHEMA);
    upgradeFromOneProgram(database);
    prepared.add(database);
  }
  return database;
}

/** An uploaded program file, read and checked, ready to be stored as a revision. */
export type ProgramUpload = {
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

/** A program id from the outside world as SQLite's integer key; `null` when it cannot be one. */
function programKey(programId: string): number | null {
  const key = Number(programId);
  return /^\d+$/.test(programId) && Number.isSafeInteger(key) ? key : null;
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

function storeRevision(
  database: DatabaseSync,
  program: { key: number; revision: number },
  upload: ProgramUpload,
  importedAt: string,
) {
  const { calendar } = upload.program;
  const inserted = database
    .prepare(
      `INSERT INTO schedule_program_revisions (program_id, ${REVISION_COLUMNS})
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      program.key,
      program.revision,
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

/** The obra's programs in the order they were created, each with its latest revision. */
export function listPrograms(database: DatabaseSync, projectId: string): ProgramSummary[] {
  return ready(database)
    .prepare(
      `SELECT p.id, p.name, MAX(r.revision) AS revision, MAX(r.imported_at) AS imported_at
       FROM schedule_programs p JOIN schedule_program_revisions r ON r.program_id = p.id
       WHERE p.project_id = ? GROUP BY p.id ORDER BY p.id`,
    )
    .all(projectId)
    .map((row) => ({
      id: text(row, 'id'),
      name: text(row, 'name'),
      revision: numeric(row, 'revision'),
      importedAt: text(row, 'imported_at'),
    }));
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
 * Creates a program in the obra from its first upload, as its revision 1, and returns the new
 * program's id; `null` when the obra already has a program by that name.
 */
export function insertProgram(
  database: DatabaseSync,
  input: { projectId: string; name: string; upload: ProgramUpload },
  importedAt: string,
): string | null {
  return inTransaction(ready(database), () => {
    if (nameTaken(database, input.projectId, input.name)) return null;
    const created = database
      .prepare('INSERT INTO schedule_programs (project_id, name, created_at) VALUES (?, ?, ?)')
      .run(input.projectId, input.name, importedAt);
    const key = Number(created.lastInsertRowid);
    storeRevision(database, { key, revision: 1 }, input.upload, importedAt);
    return String(key);
  });
}

/**
 * Stores an upload as the next revision of one of the obra's programs and returns its number
 * (2, 3…); `null` when the program is not one of the obra's.
 */
export function insertRevision(
  database: DatabaseSync,
  input: { projectId: string; programId: string; upload: ProgramUpload },
  importedAt: string,
): number | null {
  const key = programKey(input.programId);
  if (key === null) return null;
  return inTransaction(ready(database), () => {
    const latest = database
      .prepare(
        `SELECT MAX(r.revision) AS revision
         FROM schedule_programs p JOIN schedule_program_revisions r ON r.program_id = p.id
         WHERE p.id = ? AND p.project_id = ?`,
      )
      .get(key, input.projectId);
    if (latest?.revision === null || latest?.revision === undefined) return null;
    const revision = Number(latest.revision) + 1;
    storeRevision(database, { key, revision }, input.upload, importedAt);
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

/** The latest revision of one of the obra's programs, whole; `null` when it is not the obra's. */
export function selectLatestRevision(
  database: DatabaseSync,
  projectId: string,
  programId: string,
): ProgramRevision | null {
  const key = programKey(programId);
  if (key === null) return null;
  const row: Row | undefined = ready(database)
    .prepare(
      `SELECT r.id, r.revision, r.file_name, r.imported_at, r.starts_on, r.total_days,
         r.periods_json, r.warnings_json, r.check_json
       FROM schedule_programs p JOIN schedule_program_revisions r ON r.program_id = p.id
       WHERE p.id = ? AND p.project_id = ? ORDER BY r.revision DESC LIMIT 1`,
    )
    .get(key, projectId);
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
