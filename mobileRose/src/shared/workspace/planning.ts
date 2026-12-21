import { dateConflict, type DateWindow } from '@rose/plan-review';
import { frontPath } from '@rose/plan-review';
import type { Project as Site, Task, Report } from './model';
const id = (t: Task) => t.activityId ?? t.title;
const linked = (r: Report, t: Task) =>
  r.activityId ? r.activityId === id(t) : r.title === t.title;
export const frontOf = (task: Task) => frontPath(task.plan?.front) || 'Sin frente';
export type Scope = { front: string; owner: string; query: string };
export function visible(t: Task, scope: Scope) {
  const text = [t.title, t.owner, frontOf(t)].join(' ').toLowerCase();
  return (
    (!scope.front ||
      frontOf(t) === frontPath(scope.front) ||
      frontOf(t).startsWith(frontPath(scope.front) + ' / ')) &&
    (!scope.owner || t.owner === scope.owner) &&
    text.includes(scope.query.trim().toLowerCase())
  );
}
export type PlanFields = DateWindow & {
  resources?: string[];
  front?: string;
  calendar?: 5 | 6 | 7;
  lags?: Record<string, number>;
  quantity?: number;
  unit?: string;
  baselineStart?: string;
};
export type View = { name: string; query: string; filter: string; gantt: boolean };
export type Scenario = import('@rose/plan-review').Version;
export type Planning = { views?: View[]; scenarios?: Scenario[] };
type Dates = { due: string; plan?: PlanFields; duration?: number; milestone?: boolean };
const day = 86400000;
const date = (n: number) => new Date(n).toISOString().slice(0, 10);
function works(t: Dates, n: number) {
  const weekday = new Date(n).getUTCDay() || 7;
  return weekday <= (t.plan?.calendar ?? 7);
}
function validate(t: Dates, from: string, days: number) {
  const n = Date.parse(from);
  if (!Number.isFinite(n) || !Number.isInteger(days) || Math.abs(days) > 10000)
    throw Error('Fecha o duración fuera de rango.');
  if (![5, 6, 7].includes(t.plan?.calendar ?? 7)) throw Error('Calendario no válido.');
  return n;
}
export function shift(t: Dates, from: string, days: number) {
  let n = validate(t, from, days);
  const sign = days < 0 ? -1 : 1;
  for (let left = Math.abs(days); left > 0;) {
    n += sign * day;
    if (works(t, n)) left--;
  }
  while (!works(t, n)) n += day;
  const result = date(n);
  if (!/^\d{4}-\d\d-\d\d$/.test(result)) throw Error('Fecha fuera del calendario.');
  return result;
}
export function earliest(t: Dates, predecessor: string, end: string) {
  return shift(
    t,
    end,
    (t.milestone ? 0 : Math.max(1, t.duration ?? 1)) + (t.plan?.lags?.[predecessor] ?? 0),
  );
}
export function start(t: Dates) {
  return t.due ? shift(t, t.due, t.milestone ? 0 : 1 - Math.max(1, t.duration ?? 1)) : '';
}
function planned(t: Dates & { baseline?: string }, today: string) {
  const end = t.baseline || t.due;
  if (!end) return null;
  const first = t.plan?.baselineStart || start({ ...t, due: end });
  if (today < first) return 0;
  if (today >= end) return 100;
  return fraction(t, first, end, today);
}
function fraction(t: Dates, first: string, end: string, today: string) {
  let total = 0,
    elapsed = 0;
  for (let n = Date.parse(first); n <= Date.parse(end); n += day) {
    if (!works(t, n)) continue;
    total++;
    if (date(n) <= today) elapsed++;
  }
  return total ? Math.round((100 * elapsed) / total) : null;
}
const normalize = (u: string) => u.trim().toLowerCase().replace('²', '2').replace('³', '3');
export function progress(p: Site, t: Task, today: string) {
  const rate = p.rates?.find((r) => r.taskId === id(t));
  const target = t.plan?.quantity ? t.plan : rate;
  const unit = target?.unit ?? '';
  const approved = p.reports.filter(
    (r) =>
      linked(r, t) &&
      (!r.mode || r.mode === 'Avance') &&
      r.reviews?.[0]?.status === 'Aprobado' &&
      normalize(unit) === normalize(r.unit),
  );
  const quantity = approved.reduce(
    (sum, r) => sum + Math.max(0, Number(r.quantity.replace(',', '.')) || 0),
    0,
  );
  const actual =
    approved.length && target?.quantity ? Math.round((100 * quantity) / target.quantity) : null;
  return { actual, planned: planned(t, today), quantity, unit };
}
export function delayAtEnd(tasks: Task[], source: Task, delay: number) {
  const end = Math.max(...tasks.filter((t) => t.due).map((t) => Date.parse(t.due)));
  const byId = new Map(tasks.map((t) => [id(t), t]));
  const due = new Map<Task, string>();
  function visit(t: Task): string {
    if (due.has(t)) return due.get(t)!;
    let revised = t === source ? shift(t, date(Date.parse(t.due) + delay * day), 0) : t.due;
    due.set(t, revised);
    for (const prior of t.after ?? []) {
      const predecessor = byId.get(prior);
      if (!predecessor?.due) continue;
      const next = earliest(t, prior, visit(predecessor));
      if (next > revised) revised = next;
    }
    due.set(t, revised);
    return revised;
  }
  return (Math.max(...tasks.filter((t) => t.due).map((t) => Date.parse(visit(t)))) - end) / day;
}

export function booking(t: Task) {
  return {
    id: t.activityId ?? t.title,
    title: t.title,
    from: start(t),
    due: t.due,
    done: t.done,
    milestone: t.milestone,
    resources: t.plan?.resources,
    calendar: t.plan?.calendar,
  };
}

export function windowError(task: Task, due = task.due) {
  const next = { ...task, due };
  return dateConflict(next, () => start(next));
}
