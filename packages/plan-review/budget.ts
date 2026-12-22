type Price = {
  taskId: string;
  unit: string;
  quantity: number;
  price: number;
  original?: number;
  entries?: { kind: string; amount: number; reason: string; date: string }[];
};
type Line = {
  id: string;
  title: string;
  rate?: Price;
  approved: string;
  pending: string;
  accepted?: number;
};
export function budgetReview(lines: Line[], claims: (Price & { status: string })[] = []) {
  const totals = new Map<string, { approved: number; pending: number }>();
  for (const c of claims) {
    const entry = totals.get(c.taskId) ?? { approved: 0, pending: 0 };
    if (c.status === 'Aprobada') entry.approved += c.price * c.quantity;
    if (c.status === 'En revisión') entry.pending += c.price * c.quantity;
    totals.set(c.taskId, entry);
  }
  return lines.map((line) => {
    const r = line.rate;
    const recorded = totals.get(line.id) ?? { approved: 0, pending: 0 };
    if (!r) return { ...line, value: undefined };
    const total = r.quantity * r.price;
    const change = total - (r.original ?? total);
    const committed =
      r.entries?.reduce((sum, m) => (m.kind === 'Compromiso' ? sum + m.amount : sum), 0) ?? 0;
    const excess = Math.max(0, committed - total);
    const left = Math.max(
      0,
      Math.min(r.quantity, line.accepted ?? 0) * r.price - recorded.pending - recorded.approved,
    );
    return { ...line, value: { total, change, committed, excess, left, ...recorded } };
  });
}
export type BudgetItem = ReturnType<typeof budgetReview>[number];
export const filters = [
  'Todas',
  'Sin precio',
  'Por estimar',
  'En revisión',
  'Con cambios',
  'Sobre presupuesto',
] as const;
export type BudgetFilter = (typeof filters)[number];
export function matchesBudget({ value: v }: BudgetItem, filter: BudgetFilter) {
  if (filter === 'Todas') return true;
  if (!v) return filter === 'Sin precio';
  if (filter === 'Por estimar') return v.left >= 0.005;
  if (filter === 'En revisión') return v.pending > 0;
  if (filter === 'Con cambios') return Math.abs(v.change) >= 0.005;
  return filter === 'Sobre presupuesto' && v.excess >= 0.005;
}
export function budgetFilter(query: string): BudgetFilter {
  if (/sin precio/i.test(query)) return 'Sin precio';
  if (/sobrepresupuesto|sobre presupuesto|exceso de compromisos/i.test(query))
    return 'Sobre presupuesto';
  if (/en revisi[oó]n/i.test(query)) return 'En revisión';
  if (/cambios|variaci[oó]n/i.test(query)) return 'Con cambios';
  return /por estimar/i.test(query) ? 'Por estimar' : 'Todas';
}
export const asksBudget = (query: string) =>
  /presupuesto|costos?\b|estimar|estimaci[oó]n(?:es)?|precio unitario|sin precio|exceso de compromisos/i.test(
    query,
  );
export const mxn = (n: number) => currency.format(n);
const currency = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
export function budgetSummary(items: BudgetItem[]) {
  let total = 0,
    left = 0,
    priced = 0,
    excess = 0,
    change = 0,
    approved = 0,
    pending = 0;
  for (const { value: v } of items) {
    if (!v) continue;
    priced++;
    total += v.total;
    left += v.left;
    excess += v.excess;
    change += v.change;
    approved += v.approved;
    pending += v.pending;
  }
  const heading =
    items.length === 1
      ? priced
        ? 'Partida con precio'
        : 'Partida sin precio'
      : priced + ' de ' + items.length + ' partidas con precio';
  if (!priced) return heading + ' · Sin importe calculable';
  return [
    heading + ' · MXN',
    'Presupuesto ' + mxn(total) + ' · Variación ' + mxn(change),
    'Por estimar ' + mxn(left) + ' · En revisión ' + mxn(pending),
    'Estimado aprobado ' + mxn(approved),
    'Compromisos en exceso ' + mxn(excess),
  ].join('\n');
}

export function costSnapshot(items: BudgetItem[], query: string) {
  const filter = budgetFilter(query);
  const rows = items.filter((row) => matchesBudget(row, filter));
  return rows.length ? budgetSummary(rows) : emptyBudget(filter, '');
}
export function emptyBudget(filter: BudgetFilter, query: string) {
  if (!query.trim() && filter === 'Sobre presupuesto')
    return 'Ninguna partida con precio supera su presupuesto por compromisos.';
  return 'Sin partidas con estos filtros.';
}
