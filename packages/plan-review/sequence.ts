type Row = { after?: string[]; due: string };
type Key<T> = (t: T) => string;
const day = (r: Row) => Date.parse(r.due) / 86400000;
export function sequence<T extends Row>(rows: T[], id: Key<T>) {
  const byId = new Map(rows.map((t) => [id(t), t]));
  const children = new Map<T, T[]>();
  const pending = new Map<T, number>();
  const order: T[] = [];
  for (const row of rows) {
    const parents = row.after ?? [];
    if (!parents.length) order.push(row);
    pending.set(row, parents.length);
    for (const key of parents) {
      const before = byId.get(key);
      if (!before) return { order, children, byId, error: 'Falta una predecesora.' };
      const list = children.get(before) ?? [];
      list.push(row);
      children.set(before, list);
    }
  }
  for (const row of order) {
    for (const child of children.get(row) ?? []) {
      const left = pending.get(child)! - 1;
      pending.set(child, left);
      if (!left) order.push(child);
    }
  }
  const error = order.length === rows.length ? '' : 'Revisa las dependencias circulares.';
  return { order, children, byId, error };
}
export function margin<T extends Row>(
  tasks: T[],
  source: T,
  id: Key<T>,
  earliest: (row: T, key: string, due: string) => string,
) {
  const { order, children, error } = sequence(tasks, id);
  const affected: T[] = [];
  if (error || !source.due) return { free: NaN, affected };
  const finish = Math.max(...tasks.filter((t) => t.due).map(day));
  const reachable = new Set([source]);
  for (const t of order) {
    if (!reachable.has(t)) continue;
    if (!t.due) return { free: NaN, affected };
    if (t !== source) affected.push(t);
    for (const next of children.get(t) ?? []) reachable.add(next);
  }
  const margins = new Map<T, number>();
  for (const t of order.reverse()) {
    if (!reachable.has(t)) continue;
    let free = finish - day(t);
    for (const next of children.get(t) ?? []) {
      const gap = day(next) - Date.parse(earliest(next, id(t), t.due)) / 86400000;
      free = Math.min(free, gap + margins.get(next)!);
    }
    margins.set(t, free);
  }
  return { free: margins.get(source) ?? NaN, affected };
}
export function successors(rows: { title: string }[]) {
  if (!rows.length) return 'Sin sucesoras vinculadas.';
  const names = rows
    .slice(0, 5)
    .map((r) => r.title)
    .join(', ');
  return 'Sucesoras: ' + names + (rows.length > 5 ? ' y ' + (rows.length - 5) + ' más.' : '.');
}
