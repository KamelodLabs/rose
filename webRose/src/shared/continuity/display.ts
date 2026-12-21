import type { FieldReport } from './project';
import { open } from './workday';

export function reviewState(r: FieldReport) {
  if (r.mode === 'Incidencia') return open(r) ? 'Abierta' : 'Cerrada';
  return r.reviews?.[0]?.status ?? 'Pendiente';
}
export function measured(r: FieldReport) {
  return r.mode ? r.mode === 'Avance' : !/^(incidencia|evidencia|resolución)$/i.test(r.unit);
}

const dateOptions = { day: 'numeric', month: 'short', year: 'numeric' } as const;
const calendarDay = new Intl.DateTimeFormat('es-MX', dateOptions);
const timestamp = new Intl.DateTimeFormat('es-MX', {
  ...dateOptions,
  hour: '2-digit',
  minute: '2-digit',
});
export function displayDate(value?: string) {
  if (!value) return 'Sin fecha';
  const day = value.length === 10;
  const when = new Date(day ? value + 'T12:00:00' : value);
  if (Number.isNaN(when.getTime())) return value;
  return (day ? calendarDay : timestamp).format(when);
}
export function unitLabel(unit: string) {
  return unit.replace(/^m2$/i, 'm²').replace(/^m3$/i, 'm³');
}
export function measure(r: FieldReport) {
  if (r.mode === 'Incidencia' || r.mode === 'Evidencia') return r.mode;
  return [r.quantity, unitLabel(r.unit)].filter(Boolean).join(' ') || 'Reporte';
}
export function latest(reports: FieldReport[]) {
  return reports.reduce<FieldReport | undefined>(
    (last, item) => (!last || Date.parse(last.date) < Date.parse(item.date) ? item : last),
    undefined,
  );
}
