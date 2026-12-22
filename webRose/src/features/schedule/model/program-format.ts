import { latestFinishDay, type ProgramActivity } from './program';

const DAY_MS = 24 * 60 * 60 * 1000;

const money = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  maximumFractionDigits: 0,
});

const exactMoney = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const shortDate = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const longDate = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const stamp = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Mexico_City',
});

/** `$1,473,712`, or `$1,473,711.73` when `exact`. */
export function formatMoney(value: number, exact = false): string {
  return (exact ? exactMoney : money).format(value);
}

/** Date of a program day when the program has a start date (natural days). */
export function dayDate(startsOn: string, day: number): Date {
  return new Date(Date.parse(`${startsOn}T00:00:00Z`) + (day - 1) * DAY_MS);
}

/** Program day of a date: 1 on the start date. */
export function dayOf(startsOn: string, isoDate: string): number {
  return (
    Math.round(
      (Date.parse(`${isoDate}T00:00:00Z`) - Date.parse(`${startsOn}T00:00:00Z`)) / DAY_MS,
    ) + 1
  );
}

/** `días 31–88`, or `12 feb – 10 abr` once the program has a start date. */
export function formatDayRange(start: number, end: number, startsOn: string | null): string {
  if (!startsOn) return start === end ? `día ${start}` : `días ${start}–${end}`;
  const from = shortDate.format(dayDate(startsOn, start));
  return start === end ? from : `${from} – ${shortDate.format(dayDate(startsOn, end))}`;
}

export function formatDays(days: number): string {
  const rounded = Math.round(days * 10) / 10;
  return `${rounded.toLocaleString('es-MX')} ${rounded === 1 ? 'día' : 'días'}`;
}

/** An ISO date (`2027-01-04`) as `4 ene 2027`. */
export function formatDate(isoDate: string): string {
  return longDate.format(new Date(`${isoDate}T00:00:00Z`));
}

/** The obra's calendar day: Mexico City's, so the evening is still today, not UTC's tomorrow. */
const localDay = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'America/Mexico_City',
});

/** Today's date (ISO, `2026-12-09`) in Mexico City, for the "Hoy" of the program. */
export function todayIso(now: Date = new Date()): string {
  return localDay.format(now);
}

/** When a revision was imported, in Mexico City time. */
export function formatStamp(iso: string): string {
  return stamp.format(new Date(iso));
}

/** Float of an activity in words, with the last day it may finish. */
export function floatText(activity: ProgramActivity, startsOn: string | null): string {
  const late = latestFinishDay(activity);
  if (activity.floatDays === null || late === null) return 'Sin dato en el archivo';
  if (activity.floatDays === 0) return 'Sin holgura: ruta crítica';
  return `${formatDays(activity.floatDays)}; puede terminar hasta el ${formatDayRange(late, late, startsOn)}`;
}

/** Programmed progress points in words: `20% al día 40 · 55% al día 60`. */
export function progressText(activity: ProgramActivity, startsOn: string | null): string {
  if (activity.plannedProgress.length === 0) return 'Parejo durante toda la actividad';
  return activity.plannedProgress
    .map(
      (point) =>
        `${Math.round(point.cumulative * 100)}% al ${formatDayRange(point.day, point.day, startsOn)}`,
    )
    .join(' · ');
}
