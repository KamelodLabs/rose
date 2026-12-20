import type { Rate } from './coordination';
import type { SharedProject as Site } from './project';
const unit = (s: string) => s.toLowerCase().trim().replace('²', '2').replace('³', '3');
export function valued(p: Site, r: Rate) {
  const accepted = p.reports.filter(
    (item) =>
      item.taskId === r.taskId &&
      (!item.mode || item.mode === 'Avance') &&
      item.reviews?.[0]?.status === 'Aprobado' &&
      unit(item.unit) === unit(r.unit),
  );
  const earned = accepted.reduce(
    (sum, item) => sum + Math.max(0, Number(item.quantity.replace(',', '.')) || 0),
    0,
  );
  const approved = p.claims?.filter((c) => c.taskId === r.taskId && c.status === 'Aprobada') ?? [];
  const booked = approved.reduce((sum, c) => sum + c.price * c.quantity, 0);
  const committed =
    r.entries?.filter((e) => e.kind === 'Compromiso').reduce((sum, e) => sum + e.amount, 0) ?? 0;
  const total = r.quantity * r.price;
  return {
    base: r.original ?? total,
    total,
    committed,
    earned,
    booked,
    physical: accepted.length ? Math.round((100 * earned) / r.quantity) : null,
    financial: approved.length ? Math.round((100 * booked) / total) : null,
  };
}
export const percentage = (n: number | null) => (n === null ? 'Sin datos' : n + ' %');
