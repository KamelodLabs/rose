import type { DatabaseSync } from 'node:sqlite';
import { inTransaction } from '@/shared/lib/database';

/**
 * The Programa's tables in the local SQLite database (temporary, until apiRose has the endpoint,
 * see docs/product/05-programa-de-obra.md), and the upgrades that bring an older database up to
 * date: DEC-020 (several programs per obra) and DEC-027 (the life cycle).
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

export const REVISION_COLUMNS = `revision, file_name, file_sha256, file_bytes, imported_at, starts_on,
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

/** The columns DEC-027 added: how a program was closed, and where each revision stands. */
const LIFECYCLE_COLUMNS: readonly (readonly [table: string, column: string, type: string])[] = [
  ['schedule_programs', 'closed_at', 'TEXT'],
  [
    'schedule_programs',
    'closed_reason',
    "TEXT CHECK (closed_reason IN ('concluido', 'sin-efecto'))",
  ],
  [
    'schedule_program_revisions',
    'status',
    "TEXT NOT NULL DEFAULT 'borrador' CHECK (status IN ('borrador', 'vigente', 'anterior'))",
  ],
  ['schedule_program_revisions', 'activated_at', 'TEXT'],
  ['schedule_program_revisions', 'reason', 'TEXT'],
];

/** At most one revision in force and one draft per program. */
const LIFECYCLE_INDEXES = `
CREATE UNIQUE INDEX IF NOT EXISTS schedule_program_in_force
  ON schedule_program_revisions (program_id) WHERE status = 'vigente';
CREATE UNIQUE INDEX IF NOT EXISTS schedule_program_draft
  ON schedule_program_revisions (program_id) WHERE status = 'borrador';`;

function hasColumn(database: DatabaseSync, table: string, column: string): boolean {
  return Boolean(
    database.prepare(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = ?`).get(column),
  );
}

/**
 * DEC-027 gave each revision a status and each program a closing. A database without them takes
 * the columns, and its revisions, saved when the latest one simply was the program, a status: the
 * latest of each program is in force when it has a start date and a draft when it has none; the
 * others are earlier revisions, in force from their upload until the next one.
 */
function upgradeToLifecycle(database: DatabaseSync) {
  if (!hasColumn(database, 'schedule_program_revisions', 'status')) {
    inTransaction(database, () => {
      for (const [table, column, type] of LIFECYCLE_COLUMNS) {
        if (!hasColumn(database, table, column)) {
          database.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
        }
      }
      database.exec(`
        UPDATE schedule_program_revisions SET status = 'anterior', activated_at = imported_at;
        UPDATE schedule_program_revisions
          SET status = CASE WHEN starts_on IS NULL THEN 'borrador' ELSE 'vigente' END,
              activated_at = CASE WHEN starts_on IS NULL THEN NULL ELSE imported_at END
          WHERE revision = (SELECT MAX(latest.revision) FROM schedule_program_revisions latest
                            WHERE latest.program_id = schedule_program_revisions.program_id);`);
    });
  }
  database.exec(LIFECYCLE_INDEXES);
}

const prepared = new WeakSet<DatabaseSync>();

/** The database with the Programa's tables, created or brought up to date on first use. */
export function ready(database: DatabaseSync): DatabaseSync {
  if (!prepared.has(database)) {
    database.exec(SCHEMA);
    upgradeFromOneProgram(database);
    upgradeToLifecycle(database);
    prepared.add(database);
  }
  return database;
}
