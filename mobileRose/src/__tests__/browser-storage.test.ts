import {
  createProject,
  initial,
  changeTask,
  attach,
  update,
  addTask,
} from '@/shared/workspace/model';
import { load, save } from '@/shared/workspace/storage.web';

it('keeps browser drafts, refuses stale writes and uses a readable backup', () => {
  const values = new Map<string, string>();
  const setItem = jest.fn((key: string, value: string) => values.set(key, value));
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key: string) => values.get(key) ?? null, setItem },
  });
  expect(load().state).toEqual(initial);
  const start = createProject(initial, 'A', 'One');
  save(start);
  const next = changeTask(start, { note: 'turno' });
  save(next);
  expect(load().state).toEqual(next);
  values.set('duspine.workspace', '{');
  expect(() => save(start)).toThrow();
  expect(load()).toEqual({ state: start, recovered: true });
  setItem.mockImplementationOnce(() => {
    throw new Error('quota');
  });
  expect(() => save(next)).toThrow();
  expect(load().state).toEqual(start);
});

it('never applies a delayed picker result to another task or project', () => {
  const first = createProject(initial, 'A', 'One');
  const file = { uri: 'duspine:file', name: 'a.jpg', image: true };
  const result = attach(first, file, 'task');
  const next = addTask(first, 'Two', '');
  expect(result(next)).toBe(next);
  const second = createProject(first, 'B', 'One');
  expect(result(second)).toBe(second);
  expect(attach(first, file, 'project')(second)).toBe(second);
  const changed = changeTask(first, { note: 'live' });
  const attached = result(changed);
  expect(attached.projects[0]!.tasks[0]).toMatchObject({ note: 'live', files: [file] });
  expect(update(first, { selected: 0 }).projects).toEqual(first.projects);
});
