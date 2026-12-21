import type { Entry } from './agent';
import { dateAllowed, type Task } from './model';
import { windowError, earliest, shift } from './planning';
const key = (t: Task) => t.activityId ?? t.title;
function successors(tasks: Task[]) {
  const children = new Map<string, Task[]>();
  for (const t of tasks) {
    for (const parent of t.after ?? []) {
      const list = children.get(parent) ?? [];
      list.push(t);
      children.set(parent, list);
    }
  }
  return children;
}
function forecast(tasks: Task[], source: Task, date: string) {
  if (!date || shift(source, date, 0) !== date) return;
  const children = successors(tasks);
  const waiting = new Map(tasks.map((t) => [key(t), t.after?.length ?? 0]));
  const queue = tasks.filter((t) => !t.after?.length);
  const ends = new Map<string, string>();
  for (const t of queue) {
    const due = scheduled(t, ends, t === source ? date : t.due);
    ends.set(key(t), due);
    for (const child of children.get(key(t)) ?? []) {
      const rest = waiting.get(key(child))! - 1;
      waiting.set(key(child), rest);
      if (!rest) queue.push(child);
    }
  }
  if (ends.size !== tasks.length || ends.get(key(source)) !== date) return;
  return tasks.map((t) => (ends.get(key(t)) === t.due ? t : { ...t, due: ends.get(key(t))! }));
}
function scheduled(task: Task, ends: Map<string, string>, due: string) {
  let result = due ? shift(task, due, 0) : '';
  for (const parent of task.after ?? []) {
    const end = ends.get(parent);
    if (!end) throw Error('Falta fecha de una predecesora.');
    const limit = earliest(task, parent, end);
    if (limit > result) result = limit;
  }
  const error = windowError(task, result);
  if (error) throw Error(error);
  return result;
}
function restore(tasks: Task[], e: Entry) {
  const changes = e.dateChanges ?? [{ id: key(tasks[e.task]!), before: e.original, after: e.body }];
  const byId = new Map(changes.map((c) => [c.id, c]));
  const current = new Map(tasks.map((t) => [key(t), t.due]));
  if (changes.some((c) => current.get(c.id) !== c.after)) return;
  const next = tasks.map((t) => {
    const change = byId.get(key(t));
    return change ? { ...t, due: change.before } : t;
  });
  if (next.some((t, i) => t !== tasks[i] && !dateAllowed(next, i, t.due))) return;
  return next;
}
export function dateProposal(tasks: Task[], e: Entry, undo = false) {
  return previewDate(tasks, e, undo).result;
}
export function previewDate(tasks: Task[], e: Entry, undo = false) {
  try {
    return {
      result: applyDate(tasks, e, undo),
      reason: 'Revisa la fecha vigente, el calendario y las dependencias.',
    };
  } catch (error) {
    return {
      result: undefined,
      reason: error instanceof Error ? error.message : 'Fecha no válida.',
    };
  }
}
function applyDate(tasks: Task[], e: Entry, undo: boolean) {
  const source = tasks[e.task];
  if (!source || e.original === e.body || source.due !== (undo ? e.body : e.original)) return;

  const next = undo ? restore(tasks, e) : forecast(tasks, source, e.body);
  if (!next) return;
  const changes = next.flatMap((t, i) =>
    t.due === tasks[i]!.due
      ? []
      : [{ id: key(t), before: tasks[i]!.due, after: t.due, title: t.title }],
  );
  if (changes.length) return { tasks: next, changes };
}
