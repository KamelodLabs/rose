/**
 * The calendar the start date is picked from (components/start-date-field.tsx): ISO dates
 * (`2027-01-04`) read and written at UTC midnight, so no time zone moves a day; weeks start on
 * Monday, as the site's do; names in Mexican Spanish.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** A month of the calendar: its year and its index, 0 for January. */
export type Month = { year: number; month: number };

function dateOf(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function isoOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Whether `value` is a real ISO date. */
export function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && isoOf(dateOf(value)) === value;
}

export function addDays(iso: string, days: number): string {
  return isoOf(new Date(dateOf(iso).getTime() + days * DAY_MS));
}

/** The same day `months` later, or the month's last day where it has no such day. */
export function addMonths(iso: string, months: number): string {
  const date = dateOf(iso);
  const target = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1);
  const first = new Date(target);
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0));
  const day = Math.min(date.getUTCDate(), last.getUTCDate());
  return isoOf(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), day)));
}

export function monthOf(iso: string): Month {
  const date = dateOf(iso);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
}

export function shiftMonth({ year, month }: Month, delta: number): Month {
  const date = new Date(Date.UTC(year, month + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
}

export function sameMonth(a: Month, b: Month): boolean {
  return a.year === b.year && a.month === b.month;
}

/** 0 for Monday to 6 for Sunday. */
export function weekdayOf(iso: string): number {
  return (dateOf(iso).getUTCDay() + 6) % 7;
}

/** The month's days week by week from Monday, `null` where a week reaches into the next or last. */
export function weeksOf({ year, month }: Month): (string | null)[][] {
  const first = isoOf(new Date(Date.UTC(year, month, 1)));
  const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = [
    ...Array.from({ length: weekdayOf(first) }, () => null),
    ...Array.from({ length }, (_, day) => addDays(first, day)),
  ];
  return Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => cells[week * 7 + day] ?? null),
  );
}

/** The `count` Mondays after `today`, the next first. */
export function nextMondays(today: string, count: number): string[] {
  const first = addDays(today, 7 - weekdayOf(today));
  return Array.from({ length: count }, (_, week) => addDays(first, week * 7));
}

const LONG = new Intl.DateTimeFormat('es-MX', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const PARTS = new Intl.DateTimeFormat('es-MX', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const MONTH = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const MONTH_SHORT = new Intl.DateTimeFormat('es-MX', { month: 'short', timeZone: 'UTC' });

/** `lunes, 4 de enero de 2027`. */
export function longDate(iso: string): string {
  return LONG.format(dateOf(iso));
}

/** `lun 4 ene`, short enough for a chip. */
export function chipDate(iso: string): string {
  const parts = Object.fromEntries(
    PARTS.formatToParts(dateOf(iso)).map((part) => [part.type, part.value.replace('.', '')]),
  );
  return `${parts.weekday} ${parts.day} ${parts.month}`;
}

/** `enero de 2027`. */
export function monthLabel({ year, month }: Month): string {
  return MONTH.format(new Date(Date.UTC(year, month, 1)));
}

/** `ene`, for the month buttons. */
export function shortMonth(month: number): string {
  return MONTH_SHORT.format(new Date(Date.UTC(2027, month, 1))).replace('.', '');
}

/** The week's days, Monday first: the letter on the calendar and the name assistive tech reads. */
export const WEEKDAYS = [
  ['L', 'lunes'],
  ['M', 'martes'],
  ['M', 'miércoles'],
  ['J', 'jueves'],
  ['V', 'viernes'],
  ['S', 'sábado'],
  ['D', 'domingo'],
] as const;
