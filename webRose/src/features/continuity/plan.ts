import type { Activity, SharedProject } from '@/shared/continuity/project';
import { windowError, earliest, shift, start } from '@/shared/continuity/calendar';

const day = 86400000;
export const iso = (value: number) => new Date(value * day).toISOString().slice(0, 10);
export const ordinal = (date: string) => Date.parse(date) / day;
export const lengthOf = (task: Activity) => (task.milestone ? 0 : Math.max(1, task.duration ?? 1));
export const startOf = (task: Activity) => ordinal(start(task));
export function reviseDates(tasks: Activity[], change: Activity) {
  const next = tasks.map((t) => (t.id === change.id ? change : t));
  const { queue, children, pending } = dependencies(next);
  const result = new Map<string, Activity>();
  for (const task of queue) {
    result.set(task.id, scheduled(task, result));
    for (const child of children.get(task.id) ?? []) {
      const left = pending.get(child.id)! - 1;
      pending.set(child.id, left);
      if (!left) queue.push(child);
    }
  }
  if (result.size !== next.length) throw Error('Dependencia circular: este vínculo crea un ciclo.');
  return next.map((task) => result.get(task.id)!);
}
function dependencies(next: Activity[]) {
  const byId = new Map(next.map((t) => [t.id, t]));
  const pending = new Map<string, number>();
  const children = new Map<string, Activity[]>();
  const queue: Activity[] = [];
  for (const task of next) {
    const parents = task.after ?? [];
    if (!parents.length) queue.push(task);
    pending.set(task.id, parents.length);
    for (const id of parents) {
      if (!byId.has(id)) throw Error('Falta la actividad anterior.');
      if (!children.has(id)) children.set(id, []);
      children.get(id)!.push(task);
    }
  }
  return { queue, children, pending };
}
function scheduled(task: Activity, result: Map<string, Activity>) {
  let due = task.due ? shift(task, task.due, 0) : '';
  for (const id of task.after ?? []) {
    const parent = result.get(id)!;
    const end = parent.due;
    if (!end) throw Error('Asigna fecha a ' + parent.title + ' antes de vincularla.');
    const required = earliest(task, id, end);
    if (required > due) due = required;
  }
  const error = windowError(task, due);
  if (error) throw Error(error);
  return due === task.due ? task : { ...task, due };
}

// Backtrack all binding finish-to-start chains from the final scheduled date.
// Explicit activity starts are lower bounds; undated rows have no calendar position.
export function calculate(tasks: Activity[]) {
  const dated = tasks.filter((t) => t.due);
  const end = Math.max(...dated.map((t) => ordinal(t.due)));
  const start = Math.min(...dated.map(startOf));
  const critical = new Set<string>();
  const byId = new Map(dated.map((t) => [t.id, t]));
  const queue = dated.filter((t) => ordinal(t.due) === end);
  while (queue.length) {
    const task = queue.pop()!;
    if (critical.has(task.id)) continue;
    critical.add(task.id);
    for (const id of task.after ?? []) {
      const parent = byId.get(id);
      if (parent?.due && earliest(task, id, parent.due) === task.due) queue.push(parent);
    }
  }
  return { start, end, critical, span: end - start + 1 };
}

export function importRows(rows: string[][], tasks: Activity[]): Activity[] {
  const [header, ...items] = rows;
  if (!header || !/^tarea,fecha$/i.test(header.join(',')) || !items.length || items.length > 500)
    throw Error('Usa Tarea,Fecha y hasta 500 filas.');
  const used = new Set(tasks.map((t) => t.title.toLowerCase()));
  return items.map((cells, i) => {
    const title = cells[0]?.trim();
    const due = cells[1]?.trim();
    if (!title || used.has(title.toLowerCase()) || cells.length !== 2)
      throw Error('Fila ' + (i + 2) + ': título vacío o repetido.');
    if (!due || !Number.isFinite(Date.parse(due)) || iso(ordinal(due)) !== due)
      throw Error('Fila ' + (i + 2) + ': usa AAAA-MM-DD.');
    used.add(title.toLowerCase());
    return { title, due, id: crypto.randomUUID(), blocked: false };
  });
}
export function resolveBlock(p: SharedProject, t: Activity, note: string): SharedProject {
  if (!t.blocked || !note.trim()) return p;
  const r = {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    taskId: t.id,
    title: t.title,
    blocked: false,
    quantity: '1',
    unit: 'resolución',
    note: note.trim(),
    files: [],
  };
  return {
    ...p,
    tasks: p.tasks.map((item) => (item.id === t.id ? { ...item, blocked: false } : item)),
    reports: [r, ...p.reports],
  };
}
