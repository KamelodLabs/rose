import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  FIRST_PROGRAM_NAME,
  insertProgram,
  insertRevision,
  listPrograms,
  selectLatestRevision,
  type ProgramUpload,
} from '../api/program-repository';
import { sampleProgram } from './program-fixture';

const OBRA = 'torre-alba-norte';
const OTRA_OBRA = 'hospital-san-jeronimo';

const upload: ProgramUpload = {
  fileName: 'PROGRAMA DE OBRA.xlsx',
  fileBytes: new Uint8Array([1, 2, 3]),
  check: { periodSums: 'match', largestGap: 0 },
  program: sampleProgram,
};

/** The schema from before DEC-020: one program per obra, its revisions keyed by the obra. */
const ONE_PROGRAM_SCHEMA = `
CREATE TABLE schedule_program_revisions (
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
CREATE TABLE schedule_program_activities (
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

function legacyRevision(id: number, projectId: string, revision: number, importedAt: string) {
  return `INSERT INTO schedule_program_revisions VALUES (${id}, '${projectId}', ${revision},
    'PROGRAMA DE OBRA.xlsx', 'abc', x'010203', '${importedAt}', NULL, 40,
    '[{"label":"1–20","fromDay":1,"toDay":20}]', '[]', '{"periodSums":"match","largestGap":0}');`;
}

describe('program repository', () => {
  let database: DatabaseSync;

  beforeEach(() => {
    database = new DatabaseSync(':memory:');
  });

  it('starts with no programs', () => {
    expect(listPrograms(database, OBRA)).toEqual([]);
    expect(selectLatestRevision(database, OBRA, '1')).toBeNull();
  });

  it('keeps several programs per obra, each numbering its own revisions', () => {
    const general = insertProgram(
      database,
      { projectId: OBRA, name: 'Programa general', upload },
      '2026-12-07T18:00:00.000Z',
    );
    const instalaciones = insertProgram(
      database,
      { projectId: OBRA, name: 'Instalaciones', upload },
      '2026-12-07T18:30:00.000Z',
    );
    if (!general || !instalaciones) throw new Error('programs not created');
    const dated = {
      ...upload,
      program: {
        ...sampleProgram,
        calendar: { ...sampleProgram.calendar, startsOn: '2027-01-04' },
      },
    };
    expect(
      insertRevision(
        database,
        { projectId: OBRA, programId: general, upload: dated },
        '2026-12-07T19:00:00.000Z',
      ),
    ).toBe(2);
    // Another obra's program of the same name starts its own count.
    expect(
      insertProgram(
        database,
        { projectId: OTRA_OBRA, name: 'Programa general', upload },
        '2026-12-07T20:00:00.000Z',
      ),
    ).not.toBeNull();

    expect(listPrograms(database, OBRA)).toEqual([
      {
        id: general,
        name: 'Programa general',
        revision: 2,
        importedAt: '2026-12-07T19:00:00.000Z',
      },
      {
        id: instalaciones,
        name: 'Instalaciones',
        revision: 1,
        importedAt: '2026-12-07T18:30:00.000Z',
      },
    ]);
    expect(selectLatestRevision(database, OBRA, general)).toEqual({
      revision: 2,
      fileName: 'PROGRAMA DE OBRA.xlsx',
      importedAt: '2026-12-07T19:00:00.000Z',
      check: upload.check,
      program: dated.program,
    });
    expect(selectLatestRevision(database, OBRA, instalaciones)?.revision).toBe(1);
  });

  it('refuses a second program by the same name in the obra, whatever its capitals', () => {
    const first = { projectId: OBRA, name: 'Instalaciones', upload };
    expect(insertProgram(database, first, '2026-12-07T18:00:00.000Z')).not.toBeNull();
    expect(
      insertProgram(database, { ...first, name: 'INSTALACIONES' }, '2026-12-07T19:00:00.000Z'),
    ).toBeNull();
    expect(listPrograms(database, OBRA)).toHaveLength(1);
  });

  it('never reads or revises another obra’s program', () => {
    const theirs = insertProgram(
      database,
      { projectId: OTRA_OBRA, name: 'Programa general', upload },
      '2026-12-07T18:00:00.000Z',
    );
    if (!theirs) throw new Error('program not created');

    expect(
      insertRevision(database, { projectId: OBRA, programId: theirs, upload }, '2026-12-07T19:00Z'),
    ).toBeNull();
    expect(selectLatestRevision(database, OBRA, theirs)).toBeNull();
    expect(
      insertRevision(
        database,
        { projectId: OBRA, programId: '1; --', upload },
        '2026-12-07T19:00Z',
      ),
    ).toBeNull();
    expect(selectLatestRevision(database, OTRA_OBRA, theirs)?.revision).toBe(1);
  });

  it('keeps the original file with its SHA-256', () => {
    insertProgram(database, { projectId: OBRA, name: 'Programa general', upload }, '2026-12-07');
    const row = database
      .prepare('SELECT file_sha256, file_bytes FROM schedule_program_revisions WHERE revision = 1')
      .get();
    expect(row?.file_sha256).toBe(createHash('sha256').update(upload.fileBytes).digest('hex'));
    expect(Array.from(row?.file_bytes as Uint8Array)).toEqual([1, 2, 3]);
  });

  it('stores nothing when an activity cannot be stored', () => {
    const general = insertProgram(
      database,
      { projectId: OBRA, name: 'Programa general', upload },
      '2026-12-07T18:00:00.000Z',
    );
    if (!general) throw new Error('program not created');
    const [first] = sampleProgram.activities;
    if (!first) throw new Error('fixture changed');
    const broken = { ...upload, program: { ...sampleProgram, activities: [first, first] } };

    expect(() =>
      insertRevision(database, { projectId: OBRA, programId: general, upload: broken }, 'later'),
    ).toThrow();
    expect(() =>
      insertProgram(database, { projectId: OBRA, name: 'Acabados', upload: broken }, 'later'),
    ).toThrow();
    expect(listPrograms(database, OBRA)).toEqual([
      expect.objectContaining({ id: general, revision: 1 }),
    ]);
  });

  it('upgrades a database from before DEC-020: each obra’s program and its revisions stay', () => {
    database.exec('PRAGMA foreign_keys = ON');
    database.exec(ONE_PROGRAM_SCHEMA);
    database.exec(legacyRevision(7, OBRA, 1, '2026-12-07T18:00:00.000Z'));
    database.exec(legacyRevision(9, OBRA, 2, '2026-12-07T19:00:00.000Z'));
    database.exec(legacyRevision(8, OTRA_OBRA, 1, '2026-12-07T18:30:00.000Z'));
    database.exec(`INSERT INTO schedule_program_activities VALUES
      (9, 0, 'act-01', NULL, 'PRELIMINARES', NULL, 1, 6, 0, 1000, '[]', '[]')`);

    const programs = listPrograms(database, OBRA);

    expect(programs).toEqual([
      {
        id: expect.any(String),
        name: FIRST_PROGRAM_NAME,
        revision: 2,
        importedAt: '2026-12-07T19:00:00.000Z',
      },
    ]);
    const [general] = programs;
    if (!general) throw new Error('program not upgraded');
    const latest = selectLatestRevision(database, OBRA, general.id);
    expect(latest?.program.activities.map((activity) => activity.name)).toEqual(['PRELIMINARES']);
    expect(listPrograms(database, OTRA_OBRA)).toEqual([
      expect.objectContaining({ name: FIRST_PROGRAM_NAME, revision: 1 }),
    ]);
    // Foreign keys are back on and every activity still points at its revision.
    expect(database.prepare('PRAGMA foreign_keys').get()?.foreign_keys).toBe(1);
    expect(database.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    // The obra can take more programs next to it, and the upgraded one more revisions.
    expect(
      insertProgram(database, { projectId: OBRA, name: 'Instalaciones', upload }, 'later'),
    ).not.toBeNull();
    expect(
      insertRevision(database, { projectId: OBRA, programId: general.id, upload }, 'later'),
    ).toBe(3);
  });
});
