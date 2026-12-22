const days = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
function offset(date: string, n: number) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function reportRange(request: string, base: string) {
  const text = request.toLowerCase().replace('miercoles', 'miércoles').replace('sabado', 'sábado');
  const weekday = days.findIndex((day) => text.includes(day));
  const distance = weekday < 0 ? 0 : (weekday - new Date(base + 'T12:00:00Z').getUTCDay() + 7) % 7;
  const dates = text.match(/\d{4}-\d{2}-\d{2}/g) ?? [];
  const to = dates.at(-1) ?? offset(base, text.includes('ayer') ? -1 : distance);
  if (dates.length > 1) return { from: dates[0]!, to };
  const weekly = /seman|viernes/.test(text) && !/diario|solo el/.test(text);
  const from = weekly && Number.isFinite(Date.parse(to)) ? offset(to, -6) : to;
  return { from, to };
}

export type ReportDraft = {
  from: string;
  to: string;
  summary: string;
  at: string;
  focusTask?: string;
};
function validDay(date: string) {
  return (
    typeof date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date
  );
}
export function validReportDraft(d?: ReportDraft) {
  if (d === undefined) return true;
  return (
    !!d &&
    validDay(d.from) &&
    validDay(d.to) &&
    d.from <= d.to &&
    typeof d.summary === 'string' &&
    d.summary.length <= 8000 &&
    Number.isFinite(Date.parse(d.at)) &&
    (d.focusTask === undefined || typeof d.focusTask === 'string')
  );
}

export function combinedNotes(latest: string, local: string) {
  if (!local.trim() || local.trim() === latest.trim()) return;
  const combined = [latest.trim(), local.trim()].filter(Boolean).join('\n\n');
  return combined.length <= 8000 ? combined : undefined;
}
