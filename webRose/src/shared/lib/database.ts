import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/**
 * Local SQLite database for data that has no apiRose endpoint yet (temporary, see
 * docs/monorepo/04-web.md). Server-only: `node:sqlite` never reaches the browser. Each feature
 * creates its own tables. `DUSPINE_DB_PATH` overrides the file, `:memory:` included.
 */
const holder = globalThis as typeof globalThis & { duspineDatabase?: DatabaseSync };

function writableDirectory(directory: string): boolean {
  try {
    mkdirSync(directory, { recursive: true });
    return true;
  } catch {
    return false;
  }
}

function databaseFile(): string {
  const configured = process.env.DUSPINE_DB_PATH;
  if (configured) return configured;
  const local = path.join(process.cwd(), '.data');
  // A read-only app directory (the distroless image) falls back to the system's temp folder.
  const directory = writableDirectory(local) ? local : path.join(tmpdir(), 'duspine');
  mkdirSync(directory, { recursive: true });
  return path.join(directory, 'duspine.sqlite');
}

/** The process-wide connection, opened on first use. It survives hot reloads in development. */
export function getDatabase(): DatabaseSync {
  if (!holder.duspineDatabase) {
    const database = new DatabaseSync(databaseFile());
    database.exec(
      'PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;',
    );
    holder.duspineDatabase = database;
  }
  return holder.duspineDatabase;
}

/** Runs `work` in one write transaction: all of it is stored or none of it. */
export function inTransaction<T>(database: DatabaseSync, work: () => T): T {
  database.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    database.exec('COMMIT');
    return result;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}
