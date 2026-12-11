import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { changeIssue, reportIssue } from '../api/issue-actions';
import { listIssues } from '../api/issue-repository';
import { idleIssueForm } from '../model/issue';

const mocks = vi.hoisted(() => ({
  database: null as DatabaseSync | null,
  refresh: vi.fn(),
  userAgent:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
}));

vi.mock('next/cache', () => ({ refresh: mocks.refresh }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'user-agent': mocks.userAgent }),
}));
vi.mock('@/shared/lib/database', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/shared/lib/database')>()),
  getDatabase: () => mocks.database,
}));

const OBRA = 'torre-alba-norte';
const REPORT_ID = '7d4f9a8e-1c2b-4e5f-8a9b-0c1d2e3f4a5b';
const CHANGE_ID = '8e5fab9f-2d3c-4f60-9bac-1d2e3f4a5b6c';

function reportForm(fields: Record<string, string> = {}): FormData {
  const data = new FormData();
  const values = {
    id: REPORT_ID,
    title: 'Grieta en la columna C-4',
    place: 'Nivel 3',
    kind: 'safety',
    capturedAt: '2026-12-10T15:40:00.000Z',
    latitude: '21.0213',
    longitude: '-89.62371',
    accuracy: '12',
    model: 'Pixel 8',
    ...fields,
  };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  data.append(
    'photo',
    new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], 'grieta.jpg', { type: 'image/jpeg' }),
  );
  data.append('mini', new File([new Uint8Array([1])], 'mini.jpg', { type: 'image/jpeg' }));
  data.append('photoModifiedAt', String(Date.parse('2026-12-10T15:39:00.000Z')));
  return data;
}

function database(): DatabaseSync {
  if (!mocks.database) throw new Error('no database');
  return mocks.database;
}

describe('reportIssue', () => {
  beforeEach(() => {
    mocks.database = new DatabaseSync(':memory:');
    mocks.database.exec('PRAGMA foreign_keys = ON;');
    mocks.refresh.mockClear();
  });

  it('stores the report stamped with the device, then refreshes the page', async () => {
    expect(await reportIssue(OBRA, idleIssueForm, reportForm())).toEqual({
      status: 'saved',
      id: REPORT_ID,
      number: 1,
    });
    const [issue] = listIssues(database(), OBRA);
    expect(issue?.kind).toBe('safety');
    expect(issue?.events[0]).toMatchObject({
      device: 'Android · Pixel 8 · Chrome',
      fix: { latitude: 21.0213, longitude: -89.62371, accuracy: 12 },
      capturedAt: '2026-12-10T15:40:00.000Z',
    });
    // A photo without EXIF is dated by its file.
    expect(issue?.events[0]?.photos[0]).toMatchObject({
      name: 'grieta.jpg',
      takenAt: '2026-12-10T15:39:00.000Z',
      takenWhere: null,
      hasMini: true,
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('says what is missing and leaves the page as it was', async () => {
    expect(await reportIssue(OBRA, idleIssueForm, reportForm({ place: '' }))).toEqual({
      status: 'error',
      message: 'Escribe dónde pasó: frente, nivel o zona.',
    });
    expect(await reportIssue('../otra', idleIssueForm, reportForm())).toEqual({
      status: 'error',
      message: 'Elige una obra primero.',
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});

describe('changeIssue', () => {
  beforeEach(async () => {
    mocks.database = new DatabaseSync(':memory:');
    mocks.database.exec('PRAGMA foreign_keys = ON;');
    await reportIssue(OBRA, idleIssueForm, reportForm());
    mocks.refresh.mockClear();
  });

  function changeForm(change: string, fields: Record<string, string> = {}): FormData {
    const data = new FormData();
    const values = { issueId: REPORT_ID, eventId: CHANGE_ID, change, ...fields };
    for (const [key, value] of Object.entries(values)) data.set(key, value);
    return data;
  }

  it('attends an open incidencia', async () => {
    expect(await changeIssue(OBRA, idleIssueForm, changeForm('attend'))).toEqual({
      status: 'saved',
      id: REPORT_ID,
      number: 1,
    });
    expect(listIssues(database(), OBRA)[0]?.status).toBe('attending');
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('leaves a note on it, stamped with the device, without changing its state', async () => {
    const note = '# Pendientes\n- Cotizar acero';
    expect(await changeIssue(OBRA, idleIssueForm, changeForm('note', { note }))).toEqual({
      status: 'saved',
      id: REPORT_ID,
      number: 1,
    });
    const [issue] = listIssues(database(), OBRA);
    expect(issue?.status).toBe('open');
    expect(issue?.events.at(-1)).toMatchObject({ kind: 'note', note, device: 'Android · Chrome' });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it('says why a change was refused', async () => {
    expect(
      await changeIssue(OBRA, idleIssueForm, changeForm('reopen', { note: 'Volvió' })),
    ).toEqual({
      status: 'error',
      message: 'La incidencia ya cambió de estado: recarga la página para verla como está.',
    });
    expect(await changeIssue('otra-obra', idleIssueForm, changeForm('attend'))).toEqual({
      status: 'error',
      message: 'Esa incidencia no es de esta obra.',
    });
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});
