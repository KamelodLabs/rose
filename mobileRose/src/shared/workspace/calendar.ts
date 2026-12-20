const weekdays = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
function day(text: string, base: string) {
  const iso = text.match(/\d{4}-\d{2}-\d{2}/);
  if (iso) return iso[0];
  const local = text.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (local) return [local[3], local[2]!.padStart(2, '0'), local[1]!.padStart(2, '0')].join('-');
  const weekday = weekdays.findIndex((w) => text.includes(w));
  const d = new Date(base);
  const relative = text.includes('pasado mañana') ? 2 : text.includes('mañana') ? 1 : 0;
  const offset = weekday === -1 ? relative : (weekday - d.getUTCDay() + 7) % 7 || 7;
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
function clock(text: string) {
  const match = text.match(/(?:a las? |\b(?=\d{1,2}:))(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (!match) return '';
  const hours = Number(match[1]);
  const suffix = match[3];
  if (suffix && (hours < 1 || hours > 12)) return '??:??';
  const h = suffix ? (hours % 12) + (suffix === 'pm' ? 12 : 0) : hours;
  return String(h).padStart(2, '0') + ':' + (match[2] ?? '00');
}
export function reminder(prompt: string, base: string) {
  const text = prompt.toLowerCase().replace('miercoles', 'miércoles').replace('sabado', 'sábado');
  const daily = /diari[oa]|cada día|todos los días/.test(text);
  const weekly =
    /semanal|cada semana/.test(text) || weekdays.some((w) => text.includes('cada ' + w));
  return { date: day(text, base), time: clock(text), interval: daily ? 1 : weekly ? 7 : 0 };
}
export function validTime(time?: string) {
  return !time || /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}
