import type { DatabaseSync } from 'node:sqlite';
import type { Project } from '../model/project';

/**
 * The obras in the local SQLite database (temporary, DEC-030, until apiRose has them). An obra's id
 * is read from its name (`Torre Alba Norte` → `torre-alba-norte`) and never changes, since the
 * other features save their records under it; its name is unique, whatever its case.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  location TEXT,
  created_at TEXT NOT NULL
);`;

const ID_MAX = 48;

/** An id for a name: lowercase letters and digits joined by hyphens, accents dropped. */
export function slugOf(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, ID_MAX)
    .replace(/^-+|-+$/g, '');
  return slug || 'obra';
}

/** A name for an id saved before obras had one: `torre-alba-norte` → `Torre Alba Norte`. */
function nameOf(id: string): string {
  return id
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Programs saved before obras existed point at an id with no obra (the demo's `torre-alba-norte`):
 * each such id becomes an obra named after it, so nothing saved disappears from the switcher. The
 * Programa's table is read by name only, since a feature never imports another.
 */
function adoptSavedIds(database: DatabaseSync) {
  const programs = database
    .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'schedule_programs'")
    .get();
  if (!programs) return;
  const orphans = database
    .prepare(
      `SELECT project_id AS id, MIN(created_at) AS since FROM schedule_programs
       WHERE project_id NOT IN (SELECT id FROM projects) GROUP BY project_id`,
    )
    .all() as { id: string; since: string }[];
  const insert = database.prepare(
    'INSERT OR IGNORE INTO projects (id, name, location, created_at) VALUES (?, ?, NULL, ?)',
  );
  for (const orphan of orphans) insert.run(orphan.id, nameOf(orphan.id) || orphan.id, orphan.since);
}

const prepared = new WeakSet<DatabaseSync>();

function ready(database: DatabaseSync): DatabaseSync {
  if (!prepared.has(database)) {
    database.exec(SCHEMA);
    adoptSavedIds(database);
    prepared.add(database);
  }
  return database;
}

type Row = { id: string; name: string; location: string | null };

/** Every obra, in the order they were created. */
export function listProjects(database: DatabaseSync): Project[] {
  return (
    ready(database)
      .prepare('SELECT id, name, location FROM projects ORDER BY created_at, rowid')
      .all() as Row[]
  ).map((row) => ({ id: row.id, name: row.name, location: row.location }));
}

function nameTaken(database: DatabaseSync, name: string, except: string | null): boolean {
  const row = database
    .prepare('SELECT id FROM projects WHERE name = ? AND id IS NOT ?')
    .get(name, except);
  return Boolean(row);
}

function freeId(database: DatabaseSync, name: string): string {
  const base = slugOf(name);
  const taken = database.prepare('SELECT 1 FROM projects WHERE id = ?');
  let id = base;
  for (let suffix = 2; taken.get(id); suffix += 1) id = `${base}-${suffix}`;
  return id;
}

export type ProjectInput = { name: string; location: string | null };

/** Saves a new obra; its id, or `name-taken` when another obra has its name. */
export function insertProject(database: DatabaseSync, input: ProjectInput): string | 'name-taken' {
  ready(database);
  if (nameTaken(database, input.name, null)) return 'name-taken';
  const id = freeId(database, input.name);
  database
    .prepare('INSERT INTO projects (id, name, location, created_at) VALUES (?, ?, ?, ?)')
    .run(id, input.name, input.location, new Date().toISOString());
  return id;
}

/** Renames an obra or moves its place; its id stays. */
export function updateProject(
  database: DatabaseSync,
  id: string,
  input: ProjectInput,
): 'saved' | 'not-found' | 'name-taken' {
  ready(database);
  if (nameTaken(database, input.name, id)) return 'name-taken';
  const result = database
    .prepare('UPDATE projects SET name = ?, location = ? WHERE id = ?')
    .run(input.name, input.location, id);
  return Number(result.changes) > 0 ? 'saved' : 'not-found';
}
