type Reading = {
  mode?: string;
  quantity: string;
  unit: string;
  date: string;
  reviews?: { date: string; status: string }[];
};
type Target = { quantity?: number; unit?: string };
type Work = {
  title: string;
  blocked: boolean;
  done?: boolean;
  owner?: string;
  plan?: Target & { front?: string };
};
type Plan<T extends Work, R extends Reading> = {
  tasks: T[];
  reports: R[];
  rates?: (Target & { taskId: string })[];
};
type Identity<T, R> = {
  task: (t: T) => string;
  source: (r: R) => string;
  planned: (task: T, day: string) => number | null;
};
const normalize = (s: string) => s.trim().toLowerCase().replace('²', '2').replace('³', '3');
function localDay(stamp: string) {
  if (stamp.length === 10) return stamp;
  const date = new Date(stamp);
  if (!Number.isFinite(date.valueOf())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function relevant(r: Reading, day: string, unit: string) {
  if (r.mode && r.mode !== 'Avance') return false;
  if (!r.quantity.trim() || normalize(r.unit) !== normalize(unit)) return false;
  const review = r.reviews?.find((v) => {
    const date = localDay(v.date);
    return date && date <= day;
  });
  return review?.status === 'Aprobado';
}
export function accepted(rows: Reading[], day: string, target: Target | undefined) {
  if (!target?.unit || !target.quantity || target.quantity <= 0) return null;
  let quantity: number | null = null;
  let latest = -Infinity;
  for (const r of rows) {
    if (localDay(r.date) > day || !relevant(r, day, target.unit)) continue;
    const value = Number(r.quantity.replace(',', '.'));
    if (!Number.isFinite(value) || value < 0) continue;
    if (target.unit.trim() === '%') {
      const time = Date.parse(r.date);
      if (time > latest) {
        latest = time;
        quantity = value;
      }
    } else quantity = (quantity ?? 0) + value;
  }
  return quantity === null
    ? null
    : { quantity, actual: Math.round((quantity * 100) / target.quantity) };
}
export function compareProgress<T extends Work, R extends Reading>(
  project: Plan<T, R>,
  day: string,
  keys: Identity<T, R>,
) {
  const byId = new Map<string, R[]>();
  const prices = new Map(project.rates?.map((r) => [r.taskId, r]));
  for (const report of project.reports) {
    const date = localDay(report.date);
    if (!date || date > day) continue;
    const id = keys.source(report);
    const rows = byId.get(id) ?? [];
    rows.push(report);
    byId.set(id, rows);
  }
  return project.tasks
    .map((task) => {
      const id = keys.task(task);
      const rows = byId.get(id) ?? [];
      const target = task.plan?.quantity ? task.plan : prices.get(id);
      const actual = accepted(rows, day, target)?.actual ?? null;
      const planned = keys.planned(task, day);
      const delta = actual === null || planned === null ? null : actual - planned;
      const front =
        task.plan?.front
          ?.split('/')
          .map((v) => v.trim())
          .filter(Boolean)
          .join(' / ') || 'Sin frente';
      return { task, id, front, planned, actual, delta, rows };
    })
    .sort(
      (a, b) => (a.delta ?? 0) - (b.delta ?? 0) || Number(b.task.blocked) - Number(a.task.blocked),
    );
}
type Progress = { delta: number | null; task: Work };
export const progressFilters = ['Todas', 'Con retraso', 'Sin comparación', 'Bloqueadas'] as const;
export type Focus = (typeof progressFilters)[number];
export function includesProgress(row: Progress, filter: Focus) {
  if (filter === 'Con retraso') return (row.delta ?? 0) < 0;
  if (filter === 'Sin comparación') return row.delta === null;
  if (filter === 'Bloqueadas') return row.task.blocked;
  return true;
}
export function difference(delta: number | null) {
  if (delta === null) return 'Sin comparación';
  return (delta > 0 ? '+' : '') + delta + ' pp';
}
