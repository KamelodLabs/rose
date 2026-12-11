import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { changeProgram, submitProgramFile } from '../api/program-actions';
import { listPrograms, listRevisions, selectRevision } from '../api/program-repository';
import { idleChange, type ChangeState } from '../model/change-state';
import { idleImport, type ImportState } from '../model/import-state';
import { sampleProgram } from './program-fixture';

const mocks = vi.hoisted(() => ({
  database: null as DatabaseSync | null,
  refresh: vi.fn(),
  startsOn: null as string | null,
}));

vi.mock('next/cache', () => ({ refresh: mocks.refresh }));
vi.mock('@/shared/lib/database', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/database')>()),
  getDatabase: () => mocks.database,
}));
// How a file is read is tested in program-import.test.ts: here every file reads as the sample,
// starting on `mocks.startsOn`.
vi.mock('../lib/program-import', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/program-import')>()),
  readProgramFile: () => ({
    ok: true,
    sheetName: 'Hoja1',
    program: {
      ...sampleProgram,
      calendar: { ...sampleProgram.calendar, startsOn: mocks.startsOn },
    },
    check: { periodSums: 'match', largestGap: 0 },
    colors: { execution: null, float: null },
  }),
}));

const OBRA = 'torre-alba-norte';
const FILE_NAME = 'PROGRAMA DE OBRA.xlsx';

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

function upload(fields: Record<string, string>): Promise<ImportState> {
  const data = form({ intent: 'draft', ...fields });
  data.set('file', new File(['xlsx'], FILE_NAME));
  return submitProgramFile(OBRA, idleImport, data);
}

function change(fields: Record<string, string>): Promise<ChangeState> {
  return changeProgram(OBRA, idleChange, form(fields));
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
    mocks.startsOn = null;
  });

  it('saves a new program as a draft, then revisions of it in force, refreshing each time', async () => {
    expect(await upload({ programName: ' Programa   general ' })).toEqual({
      status: 'saved',
      revision: 1,
      fileName: FILE_NAME,
      programId: '1',
      activated: false,
    });
    // The date typed in the details step is the one kept.
    expect(await upload({ programId: '1', intent: 'activate', startsOn: '2027-01-04' })).toEqual({
      status: 'saved',
      revision: 1,
      fileName: FILE_NAME,
      programId: '1',
      activated: true,
    });
    expect(
      await upload({
        programId: '1',
        intent: 'activate',
        startsOn: '2027-01-11',
        reason: '  Atraso   por lluvias ',
      }),
    ).toEqual(expect.objectContaining({ revision: 2, activated: true }));

    expect(listPrograms(database(), OBRA)).toEqual([
      expect.objectContaining({ id: '1', name: 'Programa general', state: 'vigente' }),
    ]);
    expect(listRevisions(database(), OBRA, '1')).toEqual([
      expect.objectContaining({
        status: 'vigente',
        startsOn: '2027-01-11',
        reason: 'Atraso por lluvias',
      }),
      expect.objectContaining({ status: 'anterior', startsOn: '2027-01-04' }),
    ]);
    expect(mocks.refresh).toHaveBeenCalledTimes(3);
  });

  it('takes the start date from the file when the form gives none', async () => {
    mocks.startsOn = '2027-03-01';

    expect(
      await upload({ programName: 'Programa general', intent: 'activate', startsOn: 'mañana' }),
    ).toEqual(expect.objectContaining({ activated: true }));
    expect(listRevisions(database(), OBRA, '1')[0]?.startsOn).toBe('2027-03-01');
  });

  it('stretches the program to the end the form asks for, and refuses one out of reach', async () => {
    // The sample ends on day 38; the form asks for it to end on day 57.
    await upload({ programName: 'Programa general', startsOn: '2027-01-04', endDay: '57' });
    const saved = selectRevision(database(), OBRA, '1');
    expect(saved?.program.activities.map((activity) => activity.startDay)).toEqual([1, 10, 46]);
    expect(saved?.program.calendar).toEqual(
      expect.objectContaining({ startsOn: '2027-01-04', totalDays: 60 }),
    );
    expect(saved?.program.warnings[0]?.code).toBe('stretched');

    mocks.refresh.mockClear();
    expect(await upload({ programName: 'Instalaciones', endDay: '1' })).toEqual({
      status: 'error',
      message: 'No reconocemos la fecha de fin del programa.',
      preview: expect.objectContaining({ fileName: FILE_NAME }),
    });
    expect(listPrograms(database(), OBRA)).toHaveLength(1);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('says why it did not save, keeping the reading, and leaves the page as it was', async () => {
    await upload({ programName: 'Programa general', intent: 'activate', startsOn: '2027-01-04' });
    mocks.refresh.mockClear();

    const taken = await upload({ programName: 'PROGRAMA GENERAL' });
    expect(taken).toEqual({
      status: 'error',
      message: 'La obra ya tiene un programa «PROGRAMA GENERAL».',
      preview: expect.objectContaining({ fileName: FILE_NAME, activities: 3, inForce: null }),
    });
    expect(await upload({ programName: 'Otro', intent: 'activate' })).toEqual(
      expect.objectContaining({ message: 'Para activarlo hace falta la fecha de inicio.' }),
    );
    expect(await upload({ programId: '1', intent: 'activate', startsOn: '2027-01-11' })).toEqual(
      expect.objectContaining({
        message: 'Escribe el motivo: esta revisión reemplaza a la vigente.',
      }),
    );
    expect(await upload({ programId: '999' })).toEqual(
      expect.objectContaining({ message: 'Ese programa no es de esta obra.' }),
    );
    expect(await upload({ programId: '1 OR 1=1' })).toEqual(
      expect.objectContaining({ message: 'No reconocemos el programa.' }),
    );
    expect(await upload({})).toEqual(
      expect.objectContaining({ message: 'Ponle nombre al programa.' }),
    );
    expect(listPrograms(database(), OBRA)).toEqual([
      expect.objectContaining({ name: 'Programa general', revision: 1 }),
    ]);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('only previews when it is not asked to save, against the revision in force', async () => {
    const first = await upload({ intent: 'preview', programName: 'Programa general' });
    expect(first).toEqual({
      status: 'preview',
      preview: expect.objectContaining({ program: expect.any(Object), inForce: null }),
    });
    expect(listPrograms(database(), OBRA)).toEqual([]);

    await upload({ programName: 'Programa general', intent: 'activate', startsOn: '2027-01-04' });
    mocks.refresh.mockClear();
    const next = await upload({ intent: 'preview', programId: '1' });

    expect(next.status === 'preview' && next.preview.inForce).toEqual({
      revision: 1,
      startsOn: '2027-01-04',
      program: expect.objectContaining({ activities: expect.any(Array) }),
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe('changeProgram', () => {
  beforeEach(async () => {
    mocks.database = new DatabaseSync(':memory:');
    mocks.database.exec('PRAGMA foreign_keys = ON;');
    mocks.startsOn = null;
    // Program 1 in force with a draft over it; program 2, a draft that was never in force.
    await upload({ programName: 'Programa general', intent: 'activate', startsOn: '2027-01-04' });
    await upload({ programId: '1' });
    await upload({ programName: 'Instalaciones' });
    mocks.refresh.mockClear();
  });

  it('activates a draft, saying which program to show', async () => {
    expect(
      await change({ op: 'activate', programId: '1', startsOn: '2027-01-11', reason: 'Lluvias' }),
    ).toEqual({ status: 'done', op: 'activate', programId: '1' });
    expect(listRevisions(database(), OBRA, '1').map(({ status }) => status)).toEqual([
      'vigente',
      'anterior',
    ]);
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it('discards a draft, and deletes a program that was never in force', async () => {
    expect(await change({ op: 'discard', programId: '1' })).toEqual({
      status: 'done',
      op: 'discard',
      programId: '1',
    });
    expect(await change({ op: 'delete', programId: '2' })).toEqual({
      status: 'done',
      op: 'delete',
      programId: null,
    });
    expect(listPrograms(database(), OBRA).map(({ id }) => id)).toEqual(['1']);
  });

  it('closes a program in force once its draft is gone', async () => {
    expect(await change({ op: 'close', programId: '1', closing: 'concluido' })).toEqual({
      status: 'error',
      message: 'Antes de cerrarlo, activa o descarta su borrador.',
    });
    await change({ op: 'discard', programId: '1' });
    expect(await change({ op: 'close', programId: '1', closing: 'sin-efecto' })).toEqual({
      status: 'done',
      op: 'close',
      programId: '1',
    });
    expect(listPrograms(database(), OBRA)).toEqual([
      expect.objectContaining({ id: '2' }),
      expect.objectContaining({ id: '1', state: 'cerrado', closing: 'sin-efecto' }),
    ]);
  });

  it('says why it changed nothing', async () => {
    expect(await change({ op: 'delete', programId: '1' })).toEqual({
      status: 'error',
      message: 'Ese programa ya estuvo vigente: no se elimina, se cierra.',
    });
    expect(await change({ op: 'close', programId: '1' })).toEqual({
      status: 'error',
      message: 'Elige si el programa concluyó o quedó sin efecto.',
    });
    expect(await change({ op: 'activate', programId: '1', startsOn: '2027-01-11' })).toEqual({
      status: 'error',
      message: 'Escribe el motivo: esta revisión reemplaza a la vigente.',
    });
    expect(await change({ op: 'archive', programId: '1' })).toEqual({
      status: 'error',
      message: 'No reconocemos el cambio.',
    });
    expect(await change({ op: 'delete', programId: '99' })).toEqual({
      status: 'error',
      message: 'Ese programa no es de esta obra.',
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});
