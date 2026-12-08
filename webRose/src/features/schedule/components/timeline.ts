/**
 * Layout shared by the Gantt and the S-curve under it: activity, days and amount columns, then a
 * timeline where day positions are percentages, so both line up at any width.
 */
export const TIMELINE_GRID = 'grid grid-cols-[minmax(10rem,1.5fr)_3.25rem_6rem_minmax(40rem,5fr)]';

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
