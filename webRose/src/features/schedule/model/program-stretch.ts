import {
  activityEndDay,
  programEndDay,
  type ProgramActivity,
  type ProgramPeriod,
  type ProgramWarning,
  type ProgressPoint,
  type WorkProgram,
} from './program';
import { formatDays } from './program-format';

/** The latest day a program may be stretched to end on: ten years. */
export const LONGEST_END_DAY = 3650;

/** Where a day of the program ends once every day lasts `k` days. */
function endOf(day: number, k: number): number {
  return Math.round(day * k);
}

/** Where a day of the program starts once every day lasts `k` days. */
function startOf(day: number, k: number): number {
  return 1 + Math.round((day - 1) * k);
}

/**
 * The earliest day a program may be shrunk to end on: its shortest period keeps a day at least,
 * so no period and no activity folds into nothing.
 */
export function shortestEndDay(program: WorkProgram): number {
  const lengths = program.calendar.periods.map((period) => period.toDay - period.fromDay + 1);
  const shortest = Math.max(1, Math.min(...lengths));
  return Math.max(1, Math.ceil(programEndDay(program) / shortest));
}

type Span = { startDay: number; endDay: number };

/** Progress points on their stretched days, inside the activity; two on one day keep the higher. */
function stretchPoints(points: ProgressPoint[], k: number, span: Span): ProgressPoint[] {
  const stretched: ProgressPoint[] = [];
  for (const point of points) {
    const day = Math.min(span.endDay, Math.max(span.startDay, endOf(point.day, k)));
    const last = stretched[stretched.length - 1];
    if (last && last.day === day) last.cumulative = Math.max(last.cumulative, point.cumulative);
    else stretched.push({ day, cumulative: point.cumulative });
  }
  return stretched;
}

/** An activity on its stretched days; none goes past `last`, the program's new last day. */
function stretchActivity(activity: ProgramActivity, k: number, last: number): ProgramActivity {
  const end = activityEndDay(activity);
  const startDay = Math.min(last, startOf(activity.startDay, k));
  const endDay = Math.min(last, Math.max(startDay, endOf(end, k)));
  const floatDays =
    activity.floatDays === null ? null : Math.max(0, endOf(end + activity.floatDays, k) - endDay);
  return {
    ...activity,
    startDay,
    durationDays: endDay - startDay + 1,
    floatDays,
    plannedProgress: stretchPoints(activity.plannedProgress, k, { startDay, endDay }),
  };
}

function stretchPeriod(period: ProgramPeriod, k: number): ProgramPeriod {
  const fromDay = startOf(period.fromDay, k);
  const toDay = Math.max(fromDay, endOf(period.toDay, k));
  return { label: `${fromDay}–${toDay}`, fromDay, toDay };
}

/** The note a stretched program keeps, so its history says it no longer runs as its file. */
function stretchNote(from: number, to: number): ProgramWarning {
  return {
    level: 'info',
    code: 'stretched',
    cell: null,
    message: `El programa se ${to > from ? 'alargó' : 'acortó'} de ${formatDays(from)} a ${formatDays(to)}: cada actividad, en la misma proporción.`,
  };
}

/**
 * The program stretched, or shrunk, to end on day `endDay`: every day lasts endDay / its last day
 * days, so each activity (with its float and its programmed progress) and each period keep their
 * share of the program, and a note says so. The program itself when it already ends there.
 */
export function stretchProgram(program: WorkProgram, endDay: number): WorkProgram {
  const end = programEndDay(program);
  if (end === 0 || endDay === end) return program;
  const k = endDay / end;
  const periods = program.calendar.periods.map((period) => stretchPeriod(period, k));
  const last = periods[periods.length - 1];
  return {
    calendar: {
      ...program.calendar,
      periods,
      totalDays: last?.toDay ?? endOf(program.calendar.totalDays, k),
    },
    activities: program.activities.map((activity) => stretchActivity(activity, k, endDay)),
    warnings: [stretchNote(end, endDay), ...program.warnings],
  };
}

/**
 * The day a save asks the program to end on (the form's `endDay`): `null` when it asks for none,
 * `'invalid'` when it is not a whole day between the shortest the program allows and ten years.
 */
export function endDayOf(
  value: FormDataEntryValue | null,
  program: WorkProgram,
): number | null | 'invalid' {
  if (value === null || value === '') return null;
  const day = typeof value === 'string' ? Number(value) : Number.NaN;
  if (!Number.isInteger(day)) return 'invalid';
  return day >= shortestEndDay(program) && day <= LONGEST_END_DAY ? day : 'invalid';
}
