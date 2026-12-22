import { createProject, initial, changeTask } from '@/shared/workspace/model';
import { loadStartup, load, save, pick, pickSchedule, saveCopy } from '@/shared/workspace/storage';

jest.mock('expo-file-system', () => {
  const files = new Map<string, string>();
  return {
    Paths: { document: 'app' },
    Directory: { pickDirectoryAsync: jest.fn() },
    File: class {
      static pickFileAsync = jest.fn();
      size = 10;
      async bytes() {
        return new Uint8Array([1, 2, 3]);
      }
      get uri() {
        return 'file:///' + this.name;
      }
      name: string;
      constructor(_base: string, name: string) {
        this.name = name;
      }
      get exists() {
        return files.has(this.name);
      }
      writeSync(value: string) {
        files.set(this.name, value);
      }
      async text() {
        return this.textSync();
      }
      textSync() {
        return files.get(this.name);
      }
      moveSync(dest: { name: string }) {
        files.set(dest.name, this.textSync()!);
        files.delete(this.name);
      }
    },
    files,
  };
});

it('restores a draft and recovers the previous valid snapshot after corruption', async () => {
  expect(load().state).toEqual(initial);
  const state = createProject(initial, 'Proyecto', 'Losa');
  const draft = changeTask(state, { note: 'Avance de turno' });
  save(state);
  save(draft);
  expect((await loadStartup()).state).toEqual(draft);
  expect(load().state).toEqual(draft);
  const { files } = jest.requireMock('expo-file-system');
  files.set('duspine-workspace.json', '{');
  expect(await loadStartup()).toEqual({ state, recovered: true });
  expect(load()).toEqual({ state, recovered: true });
  files.set('duspine-backup.json', '{');
  expect(load).toThrow();
});

it('uses provider MIME metadata for Android document identifiers without extensions', async () => {
  const { File } = jest.requireMock('expo-file-system');
  File.pickFileAsync.mockResolvedValue({
    canceled: false,
    result: {
      name: 'image%3A45',
      type: 'image/png',
      copy: (to: { writeSync: (s: string) => void }) => to.writeSync('image'),
    },
  });
  const attachment = await pick();
  expect(attachment?.image).toBe(true);
  expect(attachment?.uri).toMatch(/\.png$/);
});

it('keeps the original technical filename and verifies exported bytes without replacing files', async () => {
  const { File, Directory } = jest.requireMock('expo-file-system');
  File.pickFileAsync.mockResolvedValue({
    canceled: false,
    result: {
      size: 10,
      name: 'primary%3ADocuments%2FRuta%20A.dwg',
      copy: (to: { writeSync: (s: string) => void }) => to.writeSync('AC1032'),
    },
  });
  const file = await pick(undefined, true);
  expect(file?.name).toBe('Ruta A.dwg');
  const write = jest.fn();
  const createFile = jest.fn(() => ({ write, bytes: async () => new Uint8Array([1, 2, 3]) }));
  Directory.pickDirectoryAsync.mockResolvedValueOnce({
    list: () => [{ name: 'Ruta A.dwg' }],
    createFile,
  });
  expect(await saveCopy(file!)).toContain('Ya hay');
  expect(createFile).not.toHaveBeenCalled();
  Directory.pickDirectoryAsync.mockResolvedValueOnce({ list: () => [], createFile });
  expect(await saveCopy(file!)).toContain('Copia guardada');
  expect(write).toHaveBeenCalledWith(new Uint8Array([1, 2, 3]));
});

it('persists text without rewriting reports and never replays a submitted draft', () => {
  const { files } = jest.requireMock('expo-file-system');
  files.clear();
  load();
  const state = createProject(initial, 'Norte', 'Acero');
  save(state);
  const base = files.get('duspine-workspace.json');
  const a = changeTask(state, { quantity: '7' });
  save(a, state);
  const b = changeTask(a, { note: 'Tramo final' });
  save(b, a);
  expect(files.get('duspine-workspace.json')).toBe(base);
  expect(load()).toEqual({ state: b, recovered: false });
  save(state);
  expect(load()).toEqual({ state, recovered: false });
  files.set('duspine-workspace.json', '{');
  expect(load()).toEqual({ state: b, recovered: true });
});
it('recovers the preceding edit when the latest draft is damaged and keeps unsaved changes', () => {
  const { files } = jest.requireMock('expo-file-system');
  files.clear();
  load();
  const state = createProject(initial, 'Norte', 'Acero');
  save(state);
  const a = changeTask(state, { note: 'Primer tramo' });
  save(a, state);
  save(changeTask(a, { note: 'Segundo tramo' }), a);
  files.set('duspine-draft.json', '{');
  expect(load()).toEqual({ state: a, recovered: true });
  const modified = changeTask(a, { unit: 'kg' });
  const next = changeTask(modified, { note: 'Tercer tramo' });
  save(next, modified);
  expect(load()).toEqual({ state: next, recovered: false });
});

it('recovers shift details alongside the latest local note', () => {
  const state = createProject(initial, 'Puente', 'Apoyo');
  save(state);
  const next = changeTask(state, { shiftLog: { location: 'Eje 2' }, note: 'Avance' });
  save(next, state);
  expect(load().state).toEqual(next);
});

it('reads the selected CSV without saving a duplicate and limits its size', async () => {
  const { File } = jest.requireMock('expo-file-system');
  const bytes = jest.fn(async () => new TextEncoder().encode('Tarea,Fecha'));
  File.pickFileAsync
    .mockResolvedValueOnce({ canceled: true })
    .mockResolvedValueOnce({ canceled: false, result: { size: 65537, bytes } })
    .mockResolvedValueOnce({ canceled: false, result: { size: 11, bytes } });
  expect(await pickSchedule()).toBeNull();
  expect(File.pickFileAsync).toHaveBeenLastCalledWith({
    mimeTypes: expect.arrayContaining(['text/comma-separated-values', 'text/csv']),
  });
  await expect(pickSchedule()).rejects.toThrow('64 KB');
  expect(bytes).not.toHaveBeenCalled();
  expect(await pickSchedule()).toBe('Tarea,Fecha');
});
