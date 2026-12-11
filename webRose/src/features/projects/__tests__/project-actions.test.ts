import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chooseProject, saveProject } from '../api/project-actions';
import { insertProject, listProjects } from '../api/project-repository';
import { getActiveProject } from '../api/projects-api';
import { idleProjectForm } from '../model/project';

const mocks = vi.hoisted(() => ({
  database: null as DatabaseSync | null,
  jar: new Map<string, string>(),
  refresh: vi.fn(),
}));

vi.mock('next/cache', () => ({ refresh: mocks.refresh, io: async () => {} }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      mocks.jar.has(name) ? { name, value: mocks.jar.get(name) ?? '' } : undefined,
    set: (name: string, value: string) => mocks.jar.set(name, value),
  }),
}));
vi.mock('@/shared/lib/database', () => ({ getDatabase: () => mocks.database }));

function database(): DatabaseSync {
  if (!mocks.database) throw new Error('no database');
  return mocks.database;
}

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  mocks.database = new DatabaseSync(':memory:');
  mocks.jar.clear();
  mocks.refresh.mockClear();
});

describe('getActiveProject', () => {
  it('is the obra last chosen, otherwise the first, and none while there is none', async () => {
    expect(await getActiveProject()).toBeNull();

    insertProject(database(), { name: 'Torre Alba', location: null });
    insertProject(database(), { name: 'Parque Xalapa', location: 'Xalapa, Ver.' });
    expect((await getActiveProject())?.id).toBe('torre-alba');

    mocks.jar.set('duspine-obra', 'parque-xalapa');
    expect(await getActiveProject()).toEqual({
      id: 'parque-xalapa',
      name: 'Parque Xalapa',
      location: 'Xalapa, Ver.',
    });

    mocks.jar.set('duspine-obra', 'ya-no-existe');
    expect((await getActiveProject())?.id).toBe('torre-alba');
  });
});

describe('chooseProject', () => {
  it('remembers an obra for every module, and ignores an id that is no obra’s', async () => {
    insertProject(database(), { name: 'Torre Alba', location: null });

    await chooseProject('otra-obra');
    expect(mocks.jar.size).toBe(0);
    expect(mocks.refresh).not.toHaveBeenCalled();

    await chooseProject('torre-alba');
    expect(mocks.jar.get('duspine-obra')).toBe('torre-alba');
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });
});

describe('saveProject', () => {
  it('creates an obra from its name and place, squeezing spaces, and puts it in view', async () => {
    const state = await saveProject(
      idleProjectForm,
      form({ name: '  Escuela   CETIS 112 ', location: ' Pachuca, Hgo. ' }),
    );

    expect(state).toEqual({ status: 'saved', id: 'escuela-cetis-112' });
    expect(listProjects(database())).toEqual([
      { id: 'escuela-cetis-112', name: 'Escuela CETIS 112', location: 'Pachuca, Hgo.' },
    ]);
    expect(mocks.jar.get('duspine-obra')).toBe('escuela-cetis-112');
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });

  it('says what is wrong instead of saving', async () => {
    insertProject(database(), { name: 'Torre Alba', location: null });

    expect(await saveProject(idleProjectForm, form({ name: '   ' }))).toEqual({
      status: 'error',
      message: 'Escribe el nombre de la obra.',
    });
    expect(await saveProject(idleProjectForm, form({ name: 'torre alba' }))).toEqual({
      status: 'error',
      message: 'Ya hay una obra con ese nombre.',
    });
    expect(await saveProject(idleProjectForm, form({ name: 'x'.repeat(81) }))).toEqual({
      status: 'error',
      message: 'El nombre admite hasta 80 caracteres.',
    });
    expect(listProjects(database())).toHaveLength(1);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('renames the obra the form names, keeping the one in view', async () => {
    insertProject(database(), { name: 'Torre Alba Norte', location: null });
    mocks.jar.set('duspine-obra', 'torre-alba-norte');

    const state = await saveProject(
      idleProjectForm,
      form({ id: 'torre-alba-norte', name: 'Escuela CETIS 112', location: '' }),
    );

    expect(state).toEqual({ status: 'saved', id: 'torre-alba-norte' });
    expect(listProjects(database())).toEqual([
      { id: 'torre-alba-norte', name: 'Escuela CETIS 112', location: null },
    ]);
    expect(mocks.jar.get('duspine-obra')).toBe('torre-alba-norte');
    expect(await saveProject(idleProjectForm, form({ id: 'nadie', name: 'Otra obra' }))).toEqual({
      status: 'error',
      message: 'Esa obra ya no existe.',
    });
  });
});
