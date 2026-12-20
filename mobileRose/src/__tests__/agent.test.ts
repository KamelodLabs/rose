import { createProject, initial, decode, changeTask } from '@/shared/workspace/model';
import { propose, transition, entries, nextDate } from '@/shared/workspace/agent';
const start = createProject(initial, 'Aurora', 'Losa');
const log = (s: typeof start) => entries(s.projects[s.active]!);
it('supports review, pause, edit, confirm and undo across reloads', () => {
  const proposal = propose(start, 'fecha', 'Reprograma', '2027-02-01');
  expect(proposal.projects[0]!.tasks[0]!.due).toBe('');
  const paused = transition(proposal, 0, 'paused');
  expect(transition(paused, 0, 'confirmed')).toBe(paused);
  const resumed = transition(decode(JSON.stringify(paused)), 0, 'review');
  const invalid = transition(resumed, 0, 'confirmed', '2027-02-31');
  expect(invalid).toBe(resumed);
  const saved = transition(resumed, 0, 'confirmed', '2027-02-03');
  expect(saved.projects[0]!.tasks[0]!.due).toBe('2027-02-03');
  expect(transition(saved, 0, 'undone').projects[0]!.tasks[0]!.due).toBe('');
  const newer = changeTask(saved, { due: '2027-03-01' });
  expect(transition(newer, 0, 'undone')).toBe(newer);
  expect(log(createProject(saved, 'Oeste', 'Losa'))).toEqual([]);
});
it('keeps local reminders recurring and canceled actions terminal', () => {
  expect(nextDate('2028-02-28', 1)).toBe('2028-02-29');
  const reminder = propose(start, 'aviso', 'Recordar', 'Revisar');
  const canceled = transition(reminder, 0, 'canceled');
  expect(transition(canceled, 0, 'confirmed')).toBe(canceled);
  expect(log(transition(reminder, 0, 'confirmed'))[0]?.body).toBe('Revisar');
});
