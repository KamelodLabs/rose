import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { insertProject, listProjects, slugOf, updateProject } from '../api/project-repository';

describe('slugOf', () => {
  it('reads an id from a name: lowercase, no accents, words joined by hyphens', () => {
    expect(slugOf('Torre Alba Norte')).toBe('torre-alba-norte');
    expect(slugOf('  Edificación CETIS #112 ')).toBe('edificacion-cetis-112');
    expect(slugOf('¡¿?!')).toBe('obra');
  });
});

describe('project repository', () => {
  it('lists the obras in the order they were created, with their place', () => {
    const database = new DatabaseSync(':memory:');
    expect(listProjects(database)).toEqual([]);

    expect(insertProject(database, { name: 'Torre Alba Norte', location: 'Monterrey, N.L.' })).toBe(
      'torre-alba-norte',
    );
    expect(insertProject(database, { name: 'Escuela CETIS 112', location: null })).toBe(
      'escuela-cetis-112',
    );

    expect(listProjects(database)).toEqual([
      { id: 'torre-alba-norte', name: 'Torre Alba Norte', location: 'Monterrey, N.L.' },
      { id: 'escuela-cetis-112', name: 'Escuela CETIS 112', location: null },
    ]);
  });

  it('refuses a name another obra has, whatever its case, and keeps ids apart', () => {
    const database = new DatabaseSync(':memory:');
    insertProject(database, { name: 'Torre Alba', location: null });

    expect(insertProject(database, { name: 'TORRE ALBA', location: null })).toBe('name-taken');
    expect(insertProject(database, { name: 'Torre-Alba', location: null })).toBe('torre-alba-2');
  });

  it('renames an obra and moves its place without changing its id', () => {
    const database = new DatabaseSync(':memory:');
    const id = insertProject(database, { name: 'Torre Alba', location: null });
    insertProject(database, { name: 'Parque Xalapa', location: null });

    expect(updateProject(database, id, { name: 'Torre Alba Sur', location: 'Saltillo' })).toBe(
      'saved',
    );
    expect(listProjects(database)[0]).toEqual({
      id: 'torre-alba',
      name: 'Torre Alba Sur',
      location: 'Saltillo',
    });
    expect(updateProject(database, id, { name: 'parque xalapa', location: null })).toBe(
      'name-taken',
    );
    expect(updateProject(database, 'nadie', { name: 'Otra', location: null })).toBe('not-found');
  });

  it('turns the ids programs were saved under before obras existed into obras', () => {
    const database = new DatabaseSync(':memory:');
    database.exec(`
      CREATE TABLE schedule_programs (id INTEGER PRIMARY KEY, project_id TEXT, created_at TEXT);
      INSERT INTO schedule_programs (project_id, created_at) VALUES
        ('torre-alba-norte', '2026-12-09T04:19:04.657Z'),
        ('torre-alba-norte', '2026-12-10T03:17:05.558Z');`);

    expect(listProjects(database)).toEqual([
      { id: 'torre-alba-norte', name: 'Torre Alba Norte', location: null },
    ]);
    // Its name is the obra's own from then on.
    updateProject(database, 'torre-alba-norte', { name: 'Escuela CETIS 112', location: null });
    expect(listProjects(database)[0]?.name).toBe('Escuela CETIS 112');
  });
});
