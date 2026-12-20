/**
 * Layout shared by every row of the program, like the columns of the Excel it comes from:
 * activity, duration and cost, then the timeline (day positions in percent, so rows line up at
 * any width) and the S-curve's 0–100 axis.
 */
export const TIMELINE_GRID =
  'section-timeline grid grid-cols-[7rem_3.5rem_7.5rem_minmax(40rem,5fr)_2.75rem] sm:grid-cols-[minmax(10rem,1.5fr)_4.5rem_8.5rem_minmax(40rem,5fr)_2.75rem]';

/** Most period labels the header shows; with more periods, labels skip some. */
export const MAX_PERIOD_LABELS = 12;

/** Left edge of a day on the timeline, in percent. */
export function dayStart(day: number, totalDays: number): number {
  return ((day - 1) / totalDays) * 100;
}

/** Right edge of a day on the timeline, in percent. */
export function dayEnd(day: number, totalDays: number): number {
  return (day / totalDays) * 100;
}

/** Days between the faint grid lines: a tenth of a period, the width of the Excel's columns. */
export function minorStep(periodDays: number): number {
  return Math.max(1, Math.round(periodDays / 10));
}

/** Ticks of the curve's axis: every 10 % with room for them, fewer on short programs. */
export function axisTicks(rows: number): number[] {
  const step = rows >= 8 ? 10 : rows >= 4 ? 25 : 50;
  return Array.from({ length: 100 / step + 1 }, (_, index) => index * step);
}
