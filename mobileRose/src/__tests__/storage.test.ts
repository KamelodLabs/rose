import { createProject, initial, changeTask } from '@/shared/workspace/model';
import { load, save, pick } from '@/shared/workspace/storage';

jest.mock('expo-file-system', () => {
  const files = new Map<string, string>();
  return {
    Paths: { document: 'app' },
    File: class {
      static pickFileAsync = jest.fn();
      size = 10;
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

it('restores a draft and recovers the previous valid snapshot after corruption', () => {
  expect(load().state).toEqual(initial);
  const state = createProject(initial, 'Proyecto', 'Losa');
  const draft = changeTask(state, { note: 'Avance de turno' });
  save(state);
  save(draft);
  expect(load().state).toEqual(draft);
  const { files } = jest.requireMock('expo-file-system');
  files.set('duspine-workspace.json', '{');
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
