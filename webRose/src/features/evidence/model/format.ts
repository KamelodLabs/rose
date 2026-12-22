import { daysBetween, type DeviceFix, type IssueEvent } from './issue';

/**
 * How Evidencia writes moments, places and sizes, in Mexico City's time like the rest of the
 * product. Moments are absolute (`Hoy, 09:41`), never "hace 5 min", so the page reads the same on
 * the server and in the browser.
 */

const ZONE = 'America/Mexico_City';
const dayOf = new Intl.DateTimeFormat('en-CA', { timeZone: ZONE });
const clock = new Intl.DateTimeFormat('es-MX', {
  timeZone: ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const date = new Intl.DateTimeFormat('es-MX', { timeZone: ZONE, day: 'numeric', month: 'short' });
const yearDate = new Intl.DateTimeFormat('es-MX', {
  timeZone: ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const longDate = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** An EXIF time without its offset: the camera's own clock, read as written. */
const NAIVE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?$/;

function dayText(day: string, today: string, at: Date): string {
  const days = daysBetween(day, today);
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Ayer';
  return (day.slice(0, 4) === today.slice(0, 4) ? date : yearDate).format(at).replace('.', '');
}

/** `Hoy, 09:41`, `Ayer, 18:20` or `8 dic, 07:15`, against `today` (`YYYY-MM-DD`). */
export function formatMoment(iso: string, today: string): string {
  const naive = NAIVE.exec(iso);
  if (naive) {
    const [, year, month, day, hour, minute] = naive;
    // Noon in Mexico City, so the day it names is the camera's.
    const at = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 18));
    return `${dayText(`${year}-${month}-${day}`, today, at)}, ${hour}:${minute}`;
  }
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return '';
  return `${dayText(dayOf.format(at), today, at)}, ${clock.format(at)}`;
}

/** The hour alone, `09:41`, for a stamp that ticks. */
export function formatClock(at: Date): string {
  return clock.format(at);
}

/** `21.02130, -89.62371`: five decimals, about a metre. */
export function formatPlace(where: { latitude: number; longitude: number }): string {
  return `${where.latitude.toFixed(5)}, ${where.longitude.toFixed(5)}`;
}

/** `21.02130, -89.62371 · ±12 m`. */
export function formatFix(fix: DeviceFix): string {
  return `${formatPlace(fix)} · ±${Math.round(fix.accuracy)} m`;
}

/** Where and on what a record was made: `iPhone · Safari · 21.02130, -89.62371 · ±12 m`. */
export function formatMadeOn(record: Pick<IssueEvent, 'device' | 'fix'>): string {
  return record.fix
    ? `${record.device} · ${formatFix(record.fix)}`
    : `${record.device} · sin ubicación`;
}

/** `3.2 MB`, `640 KB`. */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** `YYYY-MM-DD` plus `days`. */
export function addDays(day: string, days: number): string {
  const at = new Date(`${day}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

/** `jueves 11 de diciembre`. */
export function formatDay(day: string): string {
  return longDate.format(new Date(`${day}T00:00:00Z`));
}

/** The due days a click away: today, tomorrow, in three days and in a week. */
export function dueChoices(today: string): Array<{ label: string; day: string }> {
  return [
    { label: 'Hoy', day: today },
    { label: 'Mañana', day: addDays(today, 1) },
    { label: 'En 3 días', day: addDays(today, 3) },
    { label: 'En 1 semana', day: addDays(today, 7) },
  ];
}
