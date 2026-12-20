import { createProject, initial, changeTask } from '@/shared/workspace/model';
import { load, save } from '@/shared/workspace/storage';

jest.mock('expo-file-system', () => {
  const files = new Map<string, string>();
  return {
    Paths: { document: 'app' },
    File: class {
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
