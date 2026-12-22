import { createProject, initial, finish, changeTask, decode } from '@/shared/workspace/model';
import { identify, receive, publishable, reconcile } from '@/shared/workspace/continuity';

it('round-trips 5000 activities and 10000 field reports without losing the last correction', () => {
  const state = identify(
    finish(
      changeTask(createProject(initial, 'Obra extensa', 'Losa'), {
        unit: 'm²',
        quantity: '3',
        note: 'Turno completo',
      }),
    ),
  );
  const sample = publishable(state.projects[0]!, String);
  const tasks = Array.from({ length: 5000 }, (_, i) => ({
    ...sample.tasks[0]!,
    id: 'activity-' + i,
    title: 'Colado ' + i,
  }));
  const reports = Array.from({ length: 10000 }, (_, i) => {
    const t = tasks[i % tasks.length]!;
    return {
      ...sample.reports[0]!,
      id: 'report-' + i,
      title: t.title,
      taskId: t.id,
      date: new Date(1750000000000 + i * 60000).toISOString(),
    };
  });
  const project = { ...sample, tasks, reports };
  const before = receive(undefined, { version: 1, project }, String, String);
  reports[9999] = { ...reports[9999]!, note: 'Corrección de supervisión' };
  const next = receive(before, { version: 2, project }, String, String);
  const saved = decode(JSON.stringify({ ...state, projects: [next] })).projects[0]!;
  expect(reconcile(saved, 2)).toBe('idle');
  expect(saved.tasks).toHaveLength(5000);
  expect(saved.reports).toHaveLength(10000);
  expect(saved.reports[9999]?.note).toBe('Corrección de supervisión');
  expect(saved.reports[9999]?.activityId).toBe(tasks[4999]!.id);
});
