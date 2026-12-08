import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { submitProgramFile } from '../api/program-actions';
import { listPrograms } from '../api/program-repository';
import { idleImport, type ImportState } from '../model/import-state';
import { sampleProgram } from './program-fixture';

const mocks = vi.hoisted(() => ({ database: null as DatabaseSync | null, refresh: vi.fn() }));

vi.mock('next/cache', () => ({ refresh: mocks.refresh }));
vi.mock('@/shared/lib/database', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/database')>()),
  getDatabase: () => mocks.database,
}));
// How a file is read is tested in program-import.test.ts: here every file reads as the sample.
vi.mock('../lib/program-import', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/program-import')>()),
  readProgramFile: () => ({
    ok: true,
    sheetName: 'Hoja1',
    program: sampleProgram,
    check: { periodSums: 'match', largestGap: 0 },
    colors: { execution: null, float: null },
  }),
}));

const OBRA = 'torre-alba-norte';
const FILE_NAME = 'PROGRAMA DE OBRA.xlsx';

function upload(fields: Record<string, string>): Promise<ImportState> {
  const data = new FormData();
  data.set('file', new File(['xlsx'], FILE_NAME));
  data.set('intent', 'save');
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return submitProgramFile(OBRA, idleImport, data);
}

function database(): DatabaseSync {
  if (!mocks.database) throw new Error('no database');
  return mocks.database;
}

describe('submitProgramFile', () => {
  beforeEach(() => {
    mocks.database = new DatabaseSync(':memory:');
    mocks.database.exec('PRAGMA foreign_keys = ON;');
    mocks.refresh.mockClear();
  });

  it('saves a new program, then revisions of it, refreshing the page each time', async () => {
    const first = await upload({ programName: ' Programa   general ' });
    if (first.status !== 'saved') throw new Error(`expected it saved, got ${first.status}`);
    expect(first).toEqual({ status: 'saved', revision: 1, fileName: FILE_NAME, programId: '1' });

    expect(await upload({ programId: first.programId })).toEqual({
      status: 'saved',
      revision: 2,
      fileName: FILE_NAME,
      programId: first.programId,
    });
    expect(listPrograms(database(), OBRA)).toEqual([
      expect.objectContaining({ id: first.programId, name: 'Programa general', revision: 2 }),
    ]);
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
  });

  it('says why it did not save, and leaves the page as it was', async () => {
    await upload({ programName: 'Programa general' });
    mocks.refresh.mockClear();

    expect(await upload({ programName: 'PROGRAMA GENERAL' })).toEqual({
      status: 'error',
      message: 'La obra ya tiene un programa «PROGRAMA GENERAL».',
    });
    expect(await upload({ programId: '999' })).toEqual({
      status: 'error',
      message: 'Ese programa no es de esta obra.',
    });
    expect(await upload({ programId: '1 OR 1=1' })).toEqual({
      status: 'error',
      message: 'No reconocemos el programa.',
    });
    expect(await upload({})).toEqual({ status: 'error', message: 'Ponle nombre al programa.' });
    expect(listPrograms(database(), OBRA)).toEqual([
      expect.objectContaining({ name: 'Programa general', revision: 1 }),
    ]);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('only previews when it is not asked to save', async () => {
    const state = await upload({ intent: 'preview', programName: 'Programa general' });

    expect(state.status).toBe('preview');
    expect(listPrograms(database(), OBRA)).toEqual([]);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});
