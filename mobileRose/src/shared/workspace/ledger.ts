import { asksBudget, budgetReview, costSnapshot } from '@rose/plan-review/budget';
import type { Rate } from './coordination';
import type { Project as Site } from './model';
const unit = (s: string) => s.toLowerCase().trim().replace('²', '2').replace('³', '3');
type Reading = { value: number; time: number };
type Measures = Map<string, Reading>;
function valid(value: number, raw: string) {
  return raw.trim() && Number.isFinite(value) && value >= 0;
}
function record(group: Measures, report: Site['reports'][number]) {
  const name = unit(report.unit);
  const prior = group.get(name);
  const time = Date.parse(report.date) || 0;
  const value = Number(report.quantity.replace(',', '.'));
  if (!name || !valid(value, report.quantity)) return;
  if (name === '%' && prior && prior.time >= time) return;
  group.set(name, { time, value: name === '%' ? value : (prior?.value ?? 0) + value });
}
const cache = new WeakMap<
  Site['reports'],
  Map<string, { approved: Measures; pending: Measures }>
>();
function measured(p: Site) {
  const existing = cache.get(p.reports);
  if (existing) return existing;
  const totals = new Map<string, { approved: Measures; pending: Measures }>();
  for (const report of p.reports) {
    const id = report.activityId;
    if (!id || !['Avance', undefined].includes(report.mode)) continue;
    const status = report.reviews?.[0]?.status;
    if (status === 'Observado') continue;
    const groups = totals.get(id) ?? { approved: new Map(), pending: new Map() };
    record(status === 'Aprobado' ? groups.approved : groups.pending, report);
    totals.set(id, groups);
  }
  cache.set(p.reports, totals);
  return totals;
}
export function earnedQuantity(p: Site, r: Rate) {
  return measured(p).get(r.taskId)?.approved.get(unit(r.unit))?.value;
}
export function fieldCount(p: Site) {
  const totals = measured(p);
  const ids = new Set(p.rates?.map((r) => r.taskId));
  return p.tasks.filter((t) => {
    const id = t.activityId ?? '';
    const group = totals.get(id);
    return ids.has(id) || group?.approved.size || group?.pending.size;
  }).length;
}
const quantityFormat = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 6 });
function amounts(values?: Measures) {
  return (
    Array.from(
      values ?? [],
      ([name, reading]) =>
        quantityFormat.format(reading.value) +
        ' ' +
        name.replace(/^m2$/, 'm²').replace(/^m3$/, 'm³'),
    ).join(' · ') || '—'
  );
}
export function fieldRows(p: Site) {
  const totals = measured(p);
  const rates = new Map(p.rates?.map((r) => [r.taskId, r]));
  return p.tasks.map((task) => {
    const id = task.activityId ?? '';
    const values = totals.get(id);
    const approved = amounts(values?.approved);
    const pending = amounts(values?.pending);
    const units = new Set([...(values?.approved.keys() ?? []), ...(values?.pending.keys() ?? [])]);
    return {
      id,
      title: task.title,
      approved,
      pending,
      unit: units.size === 1 ? [...units][0]! : '',
      rate: rates.get(id),
    };
  });
}
export function valued(p: Site, r: Rate) {
  const accepted = earnedQuantity(p, r);
  const earned = accepted ?? 0;
  const approved = p.claims?.filter((c) => c.taskId === r.taskId && c.status === 'Aprobada') ?? [];
  const booked = approved.reduce((sum, c) => sum + c.price * c.quantity, 0);
  const committed =
    r.entries?.filter((e) => e.kind === 'Compromiso').reduce((sum, e) => sum + e.amount, 0) ?? 0;
  const total = r.quantity * r.price;
  const review = (p.claims ?? []).filter(
    (c) => c.taskId === r.taskId && c.status === 'En revisión',
  );
  const pending = review.reduce((sum, c) => sum + c.quantity * c.price, 0);
  const left = Math.max(0, Math.min(total, earned * r.price) - booked - pending);
  return {
    left,
    pending,
    base: r.original ?? total,
    total,
    committed,
    earned,
    booked,
    physical: accepted !== undefined ? Math.round((100 * earned) / r.quantity) : null,
    financial: approved.length ? Math.round((100 * booked) / total) : null,
  };
}
export const percentage = (n: number | null) => (n === null ? 'Sin datos' : n + ' %');

const pesos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
function priceLine(p: Site, rate: Rate) {
  const v = valued(p, rate);
  return [
    'Por estimar ' + pesos.format(v.left),
    'Presupuesto ' + pesos.format(v.total),
    'En revisión ' + pesos.format(v.pending),
    'Estimado aprobado ' + pesos.format(v.booked),
  ].join('\n');
}
export function costAnswer(p: Site, query: string, id?: string) {
  if (!asksBudget(query)) return;
  if (!id && p.tasks.length > 1) return costSnapshot(budgetItems(p), query);
  const rows = fieldRows(p).filter((row) => !id || row.id === id);
  return (
    rows
      .map(
        (row) =>
          row.title +
          ' · Campo aprobado ' +
          row.approved +
          '\n' +
          (row.rate ? priceLine(p, row.rate) : 'Sin precio'),
      )
      .join('\n\n') || 'Sin partidas en este alcance.'
  );
}

export function budgetItems(p: Site) {
  return budgetReview(
    fieldRows(p).map((row) => ({
      ...row,
      accepted: row.rate ? earnedQuantity(p, row.rate) : undefined,
    })),
    p.claims,
  );
}
