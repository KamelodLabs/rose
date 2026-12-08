import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { insertRevision, selectLatestRevision, type NewRevision } from '../api/program-repository';
import { sampleProgram } from './program-fixture';

const upload: NewRevision = {
  projectId: 'torre-alba-norte',
  fileName: 'PROGRAMA DE OBRA.xlsx',
  fileBytes: new Uint8Array([1, 2, 3]),
  check: { periodSums: 'match', largestGap: 0 },
  program: sampleProgram,
};

describe('program repository', () => {
  let database: DatabaseSync;

  beforeEach(() => {
    database = new DatabaseSync(':memory:');
  });

  it('starts empty', () => {
    expect(selectLatestRevision(database, 'torre-alba-norte')).toBeNull();
  });

  it('numbers revisions per project and returns the latest one whole', () => {
    expect(insertRevision(database, upload, '2026-12-07T18:00:00.000Z')).toBe(1);
    const second = {
      ...upload,
      program: {
        ...sampleProgram,
        calendar: { ...sampleProgram.calendar, startsOn: '2027-01-04' },
      },
    };
    expect(insertRevision(database, second, '2026-12-07T19:00:00.000Z')).toBe(2);
    expect(
      insertRevision(
        database,
        { ...upload, projectId: 'hospital-san-jeronimo' },
        '2026-12-07T20:00:00.000Z',
      ),
    ).toBe(1);

    expect(selectLatestRevision(database, 'torre-alba-norte')).toEqual({
      revision: 2,
      fileName: 'PROGRAMA DE OBRA.xlsx',
      importedAt: '2026-12-07T19:00:00.000Z',
      check: upload.check,
      program: second.program,
    });
    expect(selectLatestRevision(database, 'hospital-san-jeronimo')?.revision).toBe(1);
  });

  it('keeps the original file with its SHA-256', () => {
    insertRevision(database, upload, '2026-12-07T18:00:00.000Z');
    const row = database
      .prepare('SELECT file_sha256, file_bytes FROM schedule_program_revisions WHERE revision = 1')
      .get();
    expect(row?.file_sha256).toBe(createHash('sha256').update(upload.fileBytes).digest('hex'));
    expect(Array.from(row?.file_bytes as Uint8Array)).toEqual([1, 2, 3]);
  });

  it('stores nothing when an activity cannot be stored', () => {
    insertRevision(database, upload, '2026-12-07T18:00:00.000Z');
    const [first] = sampleProgram.activities;
    if (!first) throw new Error('fixture changed');
    const broken = { ...upload, program: { ...sampleProgram, activities: [first, first] } };
    expect(() => insertRevision(database, broken, '2026-12-07T19:00:00.000Z')).toThrow();
    expect(selectLatestRevision(database, 'torre-alba-norte')?.revision).toBe(1);
  });
});
