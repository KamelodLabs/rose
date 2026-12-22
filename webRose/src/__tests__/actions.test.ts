import { it, expect } from 'vitest';
import { createGoal } from '../app/goals';
import { loadThread, saveThread } from '../app/thread';
import { transition, runDue } from '../app/actions';
import { readEntries } from '../app/journal';
const work = { name: 'Test', id: 'goals', issues: [], activities: [] };
function start(prompt: string) {
  const ctx = { work, entries: [], thread: loadThread(work.id) };
  const goal = createGoal(prompt, ctx, new Date(2027, 0, 4, 10));
  saveThread(work.id, { ...ctx.thread, goals: [goal] });
  return goal;
}
it('commits approved alerts once, then supports undo and resume', () => {
  const goal = start('Crea una alerta por retraso');
  expect(readEntries(work.id)).toEqual([]);
  transition(work.id, goal.id, 'approved');
  transition(work.id, goal.id, 'approved');
  expect(readEntries(work.id)).toHaveLength(1);
  transition(work.id, goal.id, 'cancelled');
  expect(readEntries(work.id)).toHaveLength(0);
  transition(work.id, goal.id, 'review');
  expect(loadThread(work.id).goals[0]?.stage).toBe('review');
});
it('creates the scheduled weekly report once per occurrence, as reviewable not approved', () => {
  const goal = start('Todos los viernes prepara un informe semanal');
  transition(work.id, goal.id, 'approved');
  const now = new Date(2027, 0, 8, 10);
  runDue(work, now);
  runDue(work, now);
  const { goals } = loadThread(work.id);
  expect(goals).toHaveLength(2);
  expect(goals[1]).toMatchObject({ kind: 'report', stage: 'review' });
  expect(goals[0]?.due).toBe('2027-01-15T09:00');
});
it('requires explicit progress and adds the approved note to Campo only once', () => {
  const goal = start('Anota en bitácora: recibimos grava');
  expect(() => transition(work.id, goal.id, 'approved')).toThrow();
  const note = start('Anota en bitácora: 30% terminado');
  transition(work.id, note.id, 'approved');
  expect(readEntries(work.id)).toMatchObject([
    { type: 'campo', progress: 30, body: '30% terminado' },
  ]);
  transition(work.id, note.id, 'cancelled');
  expect(readEntries(work.id)).toEqual([]);
});
