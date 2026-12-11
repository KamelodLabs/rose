import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getActivityOptions } from '../api/program-api';
import { insertProgram, type ProgramUpload } from '../api/program-repository';
import { sampleProgram } from './program-fixture';

const mocks = vi.hoisted(() => ({ database: null as DatabaseSync | null }));

vi.mock('next/cache', () => ({ io: async () => undefined }));
vi.mock('@/shared/lib/database', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/database')>()),
  getDatabase: () => mocks.database,
}));

const OBRA = 'torre-alba-norte';

/** The sample starting on 1 December: PRELIMINARES days 1–6, CIMENTACIÓN 7–30, INSTALACIONES 31–38. */
const upload: ProgramUpload = {
  fileName: 'PROGRAMA DE OBRA.xlsx',
  fileBytes: new Uint8Array([1, 2, 3]),
  check: { periodSums: 'match', largestGap: 0 },
  program: { ...sampleProgram, calendar: { ...sampleProgram.calendar, startsOn: '2026-12-01' } },
};

function save(name: string, activate: boolean) {
  if (!mocks.database) throw new Error('no database');
  insertProgram(
    mocks.database,
    { projectId: OBRA, name, upload, activate },
    '2026-12-01T18:00:00Z',
  );
}

describe('getActivityOptions', () => {
  beforeEach(() => {
    mocks.database = new DatabaseSync(':memory:');
    mocks.database.exec('PRAGMA foreign_keys = ON');
  });

  it('offers the activities of the programs in force, those under way today first', async () => {
    save('Programa general', true);
    save('Instalaciones', false);
    expect(await getActivityOptions(OBRA, '2026-12-10')).toEqual([
      { program: 'Programa general', name: 'CIMENTACIÓN', critical: true, underWay: true },
      { program: 'Programa general', name: 'PRELIMINARES', critical: true, underWay: false },
      { program: 'Programa general', name: 'INSTALACIONES', critical: false, underWay: false },
    ]);
  });

  it('offers none without a program in force', async () => {
    save('Programa general', false);
    expect(await getActivityOptions(OBRA, '2026-12-10')).toEqual([]);
  });
});
