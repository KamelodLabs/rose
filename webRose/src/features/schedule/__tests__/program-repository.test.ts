import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  FIRST_PROGRAM_NAME,
  insertProgram,
  insertRevision,
  listPrograms,
  listRevisions,
  selectRevision,
  type ProgramUpload,
  type Saved,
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

/** The same upload, starting on `startsOn`. */
function dated(startsOn: string): ProgramUpload {
  return {
    ...upload,
    program: { ...sampleProgram, calendar: { ...sampleProgram.calendar, startsOn } },
  };
}

function saved(result: Saved | string): Saved {
  if (typeof result === 'string') throw new Error(`refused: ${result}`);
  return result;
}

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

/** The schema from DEC-020 to DEC-027: several programs per obra, without a life cycle. */
const SEVERAL_PROGRAMS_SCHEMA = `
CREATE TABLE schedule_programs (
  id INTEGER PRIMARY KEY,
  project_id TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (project_id, name)
);
CREATE TABLE schedule_program_revisions (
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

const LEGACY_VALUES = `'PROGRAMA DE OBRA.xlsx', 'abc', x'010203'`;
const LEGACY_TAIL = `40, '[{"label":"1–20","fromDay":1,"toDay":20}]', '[]',
  '{"periodSums":"match","largestGap":0}'`;

function legacyRevision(id: number, projectId: string, revision: number, importedAt: string) {
  return `INSERT INTO schedule_program_revisions VALUES (${id}, '${projectId}', ${revision},
    ${LEGACY_VALUES}, '${importedAt}', NULL, ${LEGACY_TAIL});`;
}

function lifecycleLessRevision(programId: number, revision: number, startsOn: string | null) {
  const date = startsOn ? `'${startsOn}'` : 'NULL';
  return `INSERT INTO schedule_program_revisions VALUES (NULL, ${programId}, ${revision},
    ${LEGACY_VALUES}, '2026-12-0${revision}T18:00:00.000Z', ${date}, ${LEGACY_TAIL});`;
}

describe('program repository', () => {
  let database: DatabaseSync;

  beforeEach(() => {
    database = new DatabaseSync(':memory:');
    database.exec('PRAGMA foreign_keys = ON');
  });

  it('starts with no programs', () => {
    expect(listPrograms(database, OBRA)).toEqual([]);
    expect(listRevisions(database, OBRA, '1')).toEqual([]);
    expect(selectRevision(database, OBRA, '1')).toBeNull();
  });

  it('keeps several programs per obra, each numbering its own revisions', () => {
    const general = saved(
      insertProgram(
        database,
        { projectId: OBRA, name: 'Programa general', upload: dated('2027-01-04'), activate: true },
        '2026-12-07T18:00:00.000Z',
      ),
    );
    const instalaciones = saved(
      insertProgram(
        database,
        { projectId: OBRA, name: 'Instalaciones', upload, activate: false },
        '2026-12-07T18:30:00.000Z',
      ),
    );
    expect(general).toEqual({ programId: '1', revision: 1, status: 'vigente' });
    expect(instalaciones).toEqual({ programId: '2', revision: 1, status: 'borrador' });
    expect(
      insertRevision(
        database,
        {
          projectId: OBRA,
          programId: general.programId,
          upload: dated('2027-01-11'),
          activate: true,
          reason: 'Atraso en cimentación por lluvias',
        },
        '2026-12-07T19:00:00.000Z',
      ),
    ).toEqual({ programId: '1', revision: 2, status: 'vigente' });
    // Another obra's program of the same name starts its own count.
    expect(
      insertProgram(
        database,
        { projectId: OTRA_OBRA, name: 'Programa general', upload, activate: false },
        '2026-12-07T20:00:00.000Z',
      ),
    ).toEqual({ programId: '3', revision: 1, status: 'borrador' });

    expect(listPrograms(database, OBRA)).toEqual([
      {
        id: '1',
        name: 'Programa general',
        state: 'vigente',
        closing: null,
        revision: 2,
        importedAt: '2026-12-07T19:00:00.000Z',
      },
      {
        id: '2',
        name: 'Instalaciones',
        state: 'borrador',
        closing: null,
        revision: 1,
        importedAt: '2026-12-07T18:30:00.000Z',
      },
    ]);
    expect(listRevisions(database, OBRA, '1')).toEqual([
      {
        revision: 2,
        status: 'vigente',
        fileName: 'PROGRAMA DE OBRA.xlsx',
        importedAt: '2026-12-07T19:00:00.000Z',
        startsOn: '2027-01-11',
        activatedAt: '2026-12-07T19:00:00.000Z',
        reason: 'Atraso en cimentación por lluvias',
        check: upload.check,
      },
      expect.objectContaining({
        revision: 1,
        status: 'anterior',
        startsOn: '2027-01-04',
        activatedAt: '2026-12-07T18:00:00.000Z',
        reason: null,
      }),
    ]);
  });

  it('keeps one draft per program: a new upload replaces it, and takes its number', () => {
    const general = saved(
      insertProgram(
        database,
        { projectId: OBRA, name: 'Programa general', upload: dated('2027-01-04'), activate: true },
        '2026-12-07T18:00:00.000Z',
      ),
    );
    const revise = (activate: boolean, reason: string | null, at: string) =>
      insertRevision(
        database,
        { projectId: OBRA, programId: general.programId, upload, activate, reason },
        at,
      );

    expect(revise(false, null, '2026-12-07T19:00:00.000Z')).toEqual(
      expect.objectContaining({ revision: 2, status: 'borrador' }),
    );
    expect(revise(false, null, '2026-12-07T20:00:00.000Z')).toEqual(
      expect.objectContaining({ revision: 2, status: 'borrador' }),
    );
    expect(listRevisions(database, OBRA, general.programId)).toEqual([
      expect.objectContaining({ revision: 2, status: 'borrador', reason: null }),
      expect.objectContaining({ revision: 1, status: 'vigente' }),
    ]);
    expect(selectRevision(database, OBRA, general.programId, 2)?.importedAt).toBe(
      '2026-12-07T20:00:00.000Z',
    );
  });

  it('puts nothing in force without a start date, nor over the one in force without a reason', () => {
    const first = { projectId: OBRA, name: 'Programa general', upload, activate: true };
    expect(insertProgram(database, first, '2026-12-07')).toBe('no-date');
    expect(listPrograms(database, OBRA)).toEqual([]);

    const general = saved(
      insertProgram(database, { ...first, upload: dated('2027-01-04') }, '2026-12-07'),
    );
    const revision = {
      projectId: OBRA,
      programId: general.programId,
      upload: dated('2027-01-11'),
      activate: true,
      reason: null,
    };
    expect(insertRevision(database, { ...revision, upload }, 'later')).toBe('no-date');
    expect(insertRevision(database, revision, 'later')).toBe('no-reason');
    expect(listRevisions(database, OBRA, general.programId)).toEqual([
      expect.objectContaining({ revision: 1, status: 'vigente' }),
    ]);
  });

  it('refuses a second program by the same name in the obra, whatever its capitals', () => {
    const first = { projectId: OBRA, name: 'Instalaciones', upload, activate: false };
    expect(saved(insertProgram(database, first, '2026-12-07T18:00:00.000Z')).revision).toBe(1);
    expect(
      insertProgram(database, { ...first, name: 'INSTALACIONES' }, '2026-12-07T19:00:00.000Z'),
    ).toBe('name-taken');
    expect(listPrograms(database, OBRA)).toHaveLength(1);
  });

  it('never reads or revises another obra’s program', () => {
    const theirs = saved(
      insertProgram(
        database,
        { projectId: OTRA_OBRA, name: 'Programa general', upload, activate: false },
        '2026-12-07T18:00:00.000Z',
      ),
    );
    const revision = { projectId: OBRA, upload, activate: false, reason: null };

    expect(insertRevision(database, { ...revision, programId: theirs.programId }, 'later')).toBe(
      'not-found',
    );
    expect(selectRevision(database, OBRA, theirs.programId)).toBeNull();
    expect(listRevisions(database, OBRA, theirs.programId)).toEqual([]);
    expect(insertRevision(database, { ...revision, programId: '1; --' }, 'later')).toBe(
      'not-found',
    );
    expect(selectRevision(database, OTRA_OBRA, theirs.programId)?.revision).toBe(1);
  });

  it('reads a revision by its number, the one in force, or by default the one to show', () => {
    const general = saved(
      insertProgram(
        database,
        { projectId: OBRA, name: 'Programa general', upload, activate: false },
        '2026-12-07T18:00:00.000Z',
      ),
    );
    const { programId } = general;
    // A program that was never in force shows its draft.
    expect(selectRevision(database, OBRA, programId)).toEqual(
      expect.objectContaining({ revision: 1, status: 'borrador', program: sampleProgram }),
    );
    expect(selectRevision(database, OBRA, programId, 'vigente')).toBeNull();

    const revise = (activate: boolean, reason: string | null) =>
      insertRevision(
        database,
        { projectId: OBRA, programId, upload: dated('2027-01-04'), activate, reason },
        '2026-12-07T19:00:00.000Z',
      );
    expect(saved(revise(true, null)).revision).toBe(1);
    expect(saved(revise(false, null)).revision).toBe(2);

    // With a draft over it, the one in force is still the one shown.
    expect(selectRevision(database, OBRA, programId)?.revision).toBe(1);
    expect(selectRevision(database, OBRA, programId, 'vigente')?.revision).toBe(1);
    expect(selectRevision(database, OBRA, programId, 2)?.status).toBe('borrador');
    expect(selectRevision(database, OBRA, programId, 9)).toBeNull();
  });

  it('keeps the original file with its SHA-256', () => {
    insertProgram(
      database,
      { projectId: OBRA, name: 'Programa general', upload, activate: false },
      '2026-12-07',
    );
    const row = database
      .prepare('SELECT file_sha256, file_bytes FROM schedule_program_revisions WHERE revision = 1')
      .get();
    expect(row?.file_sha256).toBe(createHash('sha256').update(upload.fileBytes).digest('hex'));
    expect(Array.from(row?.file_bytes as Uint8Array)).toEqual([1, 2, 3]);
  });

  it('stores nothing when an activity cannot be stored', () => {
    const general = saved(
      insertProgram(
        database,
        { projectId: OBRA, name: 'Programa general', upload, activate: false },
        '2026-12-07T18:00:00.000Z',
      ),
    );
    const [first] = sampleProgram.activities;
    if (!first) throw new Error('fixture changed');
    const broken = { ...upload, program: { ...sampleProgram, activities: [first, first] } };

    expect(() =>
      insertRevision(
        database,
        {
          projectId: OBRA,
          programId: general.programId,
          upload: broken,
          activate: false,
          reason: null,
        },
        'later',
      ),
    ).toThrow();
    expect(() =>
      insertProgram(
        database,
        { projectId: OBRA, name: 'Acabados', upload: broken, activate: false },
        'later',
      ),
    ).toThrow();
    // The draft the failed upload would have replaced is still there.
    expect(listPrograms(database, OBRA)).toEqual([
      expect.objectContaining({ id: general.programId, revision: 1, state: 'borrador' }),
    ]);
    expect(selectRevision(database, OBRA, general.programId)?.importedAt).toBe(
      '2026-12-07T18:00:00.000Z',
    );
  });

  it('upgrades a database from before DEC-020: each obra’s program and its revisions stay', () => {
    database.exec(ONE_PROGRAM_SCHEMA);
    database.exec(legacyRevision(7, OBRA, 1, '2026-12-07T18:00:00.000Z'));
    database.exec(legacyRevision(9, OBRA, 2, '2026-12-07T19:00:00.000Z'));
    database.exec(legacyRevision(8, OTRA_OBRA, 1, '2026-12-07T18:30:00.000Z'));
    database.exec(`INSERT INTO schedule_program_activities VALUES
      (9, 0, 'act-01', NULL, 'PRELIMINARES', NULL, 1, 6, 0, 1000, '[]', '[]')`);

    const programs = listPrograms(database, OBRA);

    // Undated, the latest revision is a draft: it goes in force once it has a start date.
    expect(programs).toEqual([
      {
        id: expect.any(String),
        name: FIRST_PROGRAM_NAME,
        state: 'borrador',
        closing: null,
        revision: 2,
        importedAt: '2026-12-07T19:00:00.000Z',
      },
    ]);
    const [general] = programs;
    if (!general) throw new Error('program not upgraded');
    expect(
      selectRevision(database, OBRA, general.id)?.program.activities.map(({ name }) => name),
    ).toEqual(['PRELIMINARES']);
    expect(listPrograms(database, OTRA_OBRA)).toEqual([
      expect.objectContaining({ name: FIRST_PROGRAM_NAME, revision: 1 }),
    ]);
    // Foreign keys are back on and every activity still points at its revision.
    expect(database.prepare('PRAGMA foreign_keys').get()?.foreign_keys).toBe(1);
    expect(database.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    // The obra can take more programs next to it, and the upgraded one more revisions.
    expect(
      insertProgram(
        database,
        { projectId: OBRA, name: 'Instalaciones', upload, activate: false },
        'later',
      ),
    ).toEqual(expect.objectContaining({ revision: 1 }));
    expect(
      insertRevision(
        database,
        { projectId: OBRA, programId: general.id, upload, activate: false, reason: null },
        'later',
      ),
    ).toEqual(expect.objectContaining({ revision: 2, status: 'borrador' }));
  });

  it('upgrades a database from before DEC-027: the latest revision, dated, is in force', () => {
    database.exec(SEVERAL_PROGRAMS_SCHEMA);
    database.exec(`INSERT INTO schedule_programs VALUES
      (1, '${OBRA}', 'Programa general', '2026-12-01'),
      (2, '${OBRA}', 'Instalaciones', '2026-12-02')`);
    database.exec(lifecycleLessRevision(1, 1, '2027-01-04'));
    database.exec(lifecycleLessRevision(1, 2, '2027-01-11'));
    database.exec(lifecycleLessRevision(2, 1, null));

    expect(listPrograms(database, OBRA)).toEqual([
      expect.objectContaining({ id: '1', state: 'vigente', closing: null }),
      expect.objectContaining({ id: '2', state: 'borrador', closing: null }),
    ]);
    expect(listRevisions(database, OBRA, '1')).toEqual([
      expect.objectContaining({
        revision: 2,
        status: 'vigente',
        activatedAt: '2026-12-02T18:00:00.000Z',
      }),
      expect.objectContaining({
        revision: 1,
        status: 'anterior',
        activatedAt: '2026-12-01T18:00:00.000Z',
      }),
    ]);
    expect(listRevisions(database, OBRA, '2')).toEqual([
      expect.objectContaining({ revision: 1, status: 'borrador', activatedAt: null }),
    ]);
    // At most one revision in force per program, now enforced by the database itself.
    expect(() =>
      database.exec(
        "UPDATE schedule_program_revisions SET status = 'vigente' WHERE program_id = 1",
      ),
    ).toThrow();
  });
});
