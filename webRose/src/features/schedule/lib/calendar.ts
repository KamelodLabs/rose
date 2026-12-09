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

/** The month's first day. */
export function firstOf({ year, month }: Month): string {
  return isoOf(new Date(Date.UTC(year, month, 1)));
}

function lastOf({ year, month }: Month): string {
  return isoOf(new Date(Date.UTC(year, month + 1, 0)));
}

/**
 * The month as the calendar lays it out: six weeks from the Monday on or before its first day, so
 * every month takes the same room; the days of the months around it fill the first and last weeks.
 */
export function monthGrid(view: Month): string[][] {
  const first = firstOf(view);
  const monday = addDays(first, -weekdayOf(first));
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => addDays(monday, week * 7 + day)),
  );
}

/** Where a day is on the grid, by week and weekday; `null` when the grid does not show it. */
export function cellOf(grid: string[][], iso: string): { row: number; col: number } | null {
  const row = grid.findIndex((week) => week.includes(iso));
  const col = grid[row]?.indexOf(iso) ?? -1;
  return col < 0 ? null : { row, col };
}

/** Days from one to another, both included. */
export type DayRange = { from: string; to: string };

function within(iso: string, { from, to }: DayRange): boolean {
  return iso >= from && iso <= to;
}

/**
 * A week's stretch of the program's span over the month's own days: from one weekday to another;
 * whether the program starts or ends inside it; and whether it goes on before the month's first
 * day or after its last.
 */
export type Band = {
  row: number;
  from: number;
  to: number;
  starts: boolean;
  ends: boolean;
  before: boolean;
  after: boolean;
};

type Stretch = Pick<Band, 'row' | 'from' | 'to'>;

function bandOf(week: string[], at: Stretch, span: DayRange, month: DayRange): Band {
  const head = week[at.from] ?? '';
  const tail = week[at.to] ?? '';
  return {
    ...at,
    starts: head === span.from,
    ends: tail === span.to,
    before: head === month.from && span.from < month.from,
    after: tail === month.to && span.to > month.to,
  };
}

/** The program's span laid over the month's own days on the grid, a band per week it crosses. */
export function bandsOf(grid: string[][], view: Month, span: DayRange): Band[] {
  const month = { from: firstOf(view), to: lastOf(view) };
  return grid.flatMap((week, row) => {
    const cols = week.flatMap((iso, col) => (within(iso, span) && within(iso, month) ? [col] : []));
    const from = cols[0];
    const to = cols[cols.length - 1];
    if (from === undefined || to === undefined) return [];
    return [bandOf(week, { row, from, to }, span, month)];
  });
}

/** A month that begins inside the program: its first day, its short name, and where it falls. */
export type MonthTick = { iso: string; label: string; at: number };

/**
 * The months that begin between `start` and `until`, each at its share of the way from one to the
 * other (0 to 1), so a line from the start to the end can mark them.
 */
export function monthTicks(start: string, until: string): MonthTick[] {
  const from = dateOf(start).getTime();
  const length = dateOf(until).getTime() - from;
  const ticks: MonthTick[] = [];
  let month = shiftMonth(monthOf(start), 1);
  while (length > 0 && firstOf(month) <= until) {
    const iso = firstOf(month);
    ticks.push({
      iso,
      label: shortMonth(month.month),
      at: (dateOf(iso).getTime() - from) / length,
    });
    month = shiftMonth(month, 1);
  }
  return ticks;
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

const TILE = new Intl.DateTimeFormat('es-MX', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const MONTH = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const MONTH_NAME = new Intl.DateTimeFormat('es-MX', { month: 'long', timeZone: 'UTC' });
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

/** A day as a calendar page shows it: `{ weekday: 'lunes', day: '4', month: 'ene', year: '2027' }`. */
export type DateParts = { weekday: string; day: string; month: string; year: string };

export function partsOf(iso: string): DateParts {
  const parts = Object.fromEntries(
    TILE.formatToParts(dateOf(iso)).map((part) => [part.type, part.value.replace('.', '')]),
  );
  return {
    weekday: parts.weekday ?? '',
    day: parts.day ?? '',
    month: parts.month ?? '',
    year: parts.year ?? '',
  };
}

/** `enero de 2027`. */
export function monthLabel({ year, month }: Month): string {
  return MONTH.format(new Date(Date.UTC(year, month, 1)));
}

/** `enero`, for the calendar's title, which sets the year apart. */
export function monthName({ year, month }: Month): string {
  return MONTH_NAME.format(new Date(Date.UTC(year, month, 1)));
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
