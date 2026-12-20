export type Task = {
  id: string;
  name: string;
  startDay: number;
  durationDays: number;
  after: string[];
  owner: string;
  milestone?: boolean;
};
export type Plan = { start: string; tasks: Task[] };
export const end = (row: Task) => row.startDay + Math.max(1, Math.ceil(row.durationDays)) - 1;
export function calendar(start: string, day: number) {
  if (!start) return 'Día ' + day;
  const date = new Date(start + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + day - 1);
  return date.toISOString().slice(0, 10);
}
export function revise(tasks: Task[], change: Task) {
  if (
    !change.name.trim() ||
    tasks.some((t) => t.id !== change.id && t.name.toLowerCase() === change.name.toLowerCase())
  )
    throw Error('Escribe un nombre único.');
  const next = tasks.map((row) => (row.id === change.id ? change : row));
  if (!tasks.some((row) => row.id === change.id)) next.push(change);
  const byId = new Map(next.map((r) => [r.id, r]));
  const done = new Map<string, Task>();
  const pending = new Set<string>();
  function resolve(row: Task): Task {
    const saved = done.get(row.id);
    if (saved) return saved;
    if (pending.has(row.id)) throw Error('Esa dependencia crea un ciclo. Elige otra predecesora.');
    pending.add(row.id);
    let startDay = row.startDay;
    for (const id of row.after) {
      const predecessor = byId.get(id);
      if (!predecessor) throw Error('Falta una actividad predecesora.');
      startDay = Math.max(startDay, end(resolve(predecessor)) + 1);
    }
    const result = { ...row, startDay };
    done.set(row.id, result);
    pending.delete(row.id);
    return result;
  }
  return next.map(resolve);
}
export function changeRequest(prompt: string, tasks: Task[]) {
  const q = prompt.toLowerCase();
  const match = tasks.filter((t) => q.includes(t.name.toLowerCase()));
  if (match.length !== 1) return;
  const task = match[0]!;
  const days = Number(q.match(/(\d+)\s*d[ií]as?/)?.[1]);
  const day = Number(q.match(/(?:al |el )?d[ií]a\s+(\d+)/)?.[1]);
  const shift = q.includes('adelanta') ? -days : days;
  const startDay = day || (shift ? task.startDay + shift : task.startDay);
  return { ...task, startDay: Math.max(1, startDay) };
}
