import { createProject, initial, addTask, changeTask } from '@/shared/workspace/model';
import { visible } from '@/shared/workspace/planning';
import { identify, publishable, receive } from '@/shared/workspace/continuity';
it('preserves work calendars, views and front metadata and rejects premature or weekend dates', () => {
  const s = identify(addTask(createProject(initial, 'Torre', 'Acero'), 'Colado', '2027-01-13'));
  const p = s.projects[0]!;
  const [before, next] = p.tasks;
  before!.due = '2027-01-08';
  next!.duration = 2;
  next!.after = [before!.activityId!];
  next!.plan = { front: 'Estructura', calendar: 5, lags: { [before!.activityId!]: 1 } };
  p.planning = { views: [{ name: 'Ruta', query: '', filter: 'Ruta crítica', gantt: true }] };
  expect(changeTask(s, { due: '2027-01-12' })).toBe(s);
  expect(changeTask(s, { due: '2027-01-16' })).toBe(s);
  const restored = receive(
    undefined,
    { version: 1, project: publishable(p, String) },
    String,
    String,
  );
  expect(restored.tasks[1]!.plan).toEqual(next!.plan);
  next!.owner = 'Ana';
  expect(visible(next!, { front: 'Estructura', owner: 'Ana', query: 'col' })).toBe(true);
  expect(visible(next!, { front: 'Estructura', owner: 'Leo', query: 'col' })).toBe(false);
  expect(restored.planning).toEqual(p.planning);
});
