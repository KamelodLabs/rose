import { it, expect } from 'vitest';
import { createGoal, dueAt, buildReport } from '../app/goals';
import { loadThread, saveThread } from '../app/thread';
const time = new Date(2027, 0, 4, 10);
const work = {
  id: 'alpha',
  name: 'Centro',
  activities: [],
  issues: [{ number: 2, title: 'Fuga', place: 'Nivel 4', status: 'open', assignee: 'Sara' }],
};
it('turns a Spanish date into an editable local reminder', () => {
  expect(dueAt('Recuérdame revisar mañana a las 7 de la mañana', time)).toEqual('2027-01-05T07:00');
  expect(dueAt('Los viernes a las 3 de la tarde', time)).toEqual('2027-01-08T15:00');
});
it('creates a report draft tied to evidence and isolated across projects', () => {
  const thread = loadThread(work.id);
  const goal = createGoal('Prepara mi informe semanal', { work, entries: [], thread });
  expect(goal.kind).toBe('report');
  expect(goal.body).toContain('INC-002');
  expect(goal.stage).toBe('review');
  saveThread(work.id, { ...thread, goals: [goal] });
  expect(loadThread('beta').goals).toHaveLength(0);
  expect(loadThread(work.id).goals[0]).toEqual(goal);
  expect(buildReport(work, [], time)).toContain('Fuga');
});
it('does not treat a safety claim as approval', () => {
  expect(
    createGoal('¿Puedo retirar la cimbra?', { work, entries: [], thread: loadThread('beta') }).kind,
  ).toBe('safety');
});
it('uses unresolved records in downstream tasks and transfers only a preview', () => {
  const ctx = { work, entries: [], thread: loadThread('beta') };
  const risk = createGoal('¿Qué bloquea la obra?', ctx);
  const follow = { ...ctx, thread: { ...ctx.thread, goals: [risk] } };
  const tasks = createGoal('Convierte esto en tareas', follow);
  expect(tasks.kind).toBe('tasks');
  expect(tasks.body).toContain('Sara');
  const packet = createGoal('Envía el reporte a Drive', follow);
  expect(packet.kind).toBe('connector');
  expect(packet.body).toContain('INC-002');
  expect(packet.stage).toBe('review');
  expect(createGoal('Solo sin asignar', follow).kind).toBe('risk');
});
it('converts a field observation into a review rather than guessing progress', () => {
  const ctx = { work, entries: [], thread: loadThread('beta') };
  const note = createGoal('Anota en bitácora: se recibe grava', ctx);
  expect(note.kind).toBe('field');
  expect(note.body).toBe('se recibe grava');
  expect(note.progress).toBeUndefined();
  expect(note.stage).toBe('review');
});
