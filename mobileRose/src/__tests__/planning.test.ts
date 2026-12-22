import { impact } from '@/shared/workspace/workday';
import { propose, transition } from '@/shared/workspace/agent';
import {
  dateProposal,
  createProject,
  initial,
  addTask,
  changeTask,
} from '@/shared/workspace/model';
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

it('proposes the named activity, carries dependent dates through sync and reverses them together', () => {
  const s = identify(addTask(createProject(initial, 'Torre', 'Acero'), 'Colado', '2027-01-05'));
  const p = s.projects[0]!;
  p.tasks[0]!.due = '2027-01-04';
  p.tasks[1]!.after = [p.tasks[0]!.activityId!];
  const draft = propose(s, 'fecha', 'Reprogramar Acero 2027-01-06');
  expect(draft.projects[0]!.selected).toBe(0);
  const saved = transition(draft, 0, 'confirmed');
  const current = saved.projects[0]!;
  expect(current.tasks[1]!.due).toBe('2027-01-07');
  expect(
    receive(undefined, { version: 1, project: publishable(current, String) }, String, String)
      .history![0]!.dateChanges,
  ).toHaveLength(2);
  expect(transition(saved, 0, 'undone').projects[0]!.tasks).toEqual(p.tasks);
  current.tasks[1]!.due = '2027-01-12';
  expect(transition(saved, 0, 'undone')).toBe(saved);
});

it('preserves a date reversal after assigning IDs to an offline project', () => {
  const site = createProject(initial, 'Local', 'Losa');
  const saved = transition(propose(site, 'fecha', 'Reprogramar 2027-01-06'), 0, 'confirmed');
  const migrated = identify(saved);
  const p = migrated.projects[0]!;
  expect(p.history![0]!.dateChanges![0]!.id).toBe(p.tasks[0]!.activityId);
  expect(transition(migrated, 0, 'undone').projects[0]!.tasks[0]!.due).toBe('');
});

it('prevents field edits from shifting a successor past its deadline', () => {
  const s = identify(addTask(createProject(initial, 'Cauce', 'Bases'), 'Relleno', '2027-01-13'));
  const tasks = s.projects[0]!.tasks;
  const source = tasks[0]!;
  source.due = '2027-01-12';
  tasks[1]!.after = [source.activityId!];
  tasks[1]!.plan = { deadline: '2027-01-13' };
  expect(dateProposal(tasks, source, '2027-01-14').error).toContain('Relleno');
  expect(tasks[1]!.due).toBe('2027-01-13');
});

it('follows a reversed 5000-row chain without recursion and refuses cycles', () => {
  const base = createProject(initial, 'Torre', 'Acero').projects[0]!.tasks[0]!;
  const rows = Array.from({ length: 5000 }, (_, i) => ({
    ...base,
    activityId: 'link' + i,
    title: 'Eje ' + i,
    due: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    duration: 1,
    plan: { calendar: 7 as const },
    after: i ? ['link' + (i - 1)] : [],
  })).reverse();
  const source = rows[4999]!;
  expect(dateProposal(rows, source, '2026-01-03').changes).toHaveLength(5000);
  const answer = impact(rows, source, '2 días');
  expect(answer).toContain('se desplazaría 2 días');
  expect(answer.length).toBeLessThan(600);
  source.after = ['link4999'];
  expect(impact(rows, source, '2 días')).toContain('Revisa fechas');
  expect(dateProposal(rows, source, '2026-01-03').error).toContain('circulares');
});
