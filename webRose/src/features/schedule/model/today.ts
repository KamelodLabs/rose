import {
  activityEndDay,
  cumulativeAt,
  isCritical,
  programEndDay,
  programmedAt,
  type ProgramActivity,
  type WorkProgram,
} from './program';

/** How far ahead the residente looks, to line up crews and material: two weeks. */
export const LOOK_AHEAD_DAYS = 14;

/**
 * Where an activity stands against today: under way, starting within the look-ahead, starting
 * later, or finished by the program.
 */
export type TodayGroup = 'en-curso' | 'pronto' | 'despues' | 'terminada';

export type TodayItem = {
  activity: ProgramActivity;
  /** Share the program says it has done by the end of today, 0–1. */
  share: number;
  /**
   * Under way: days left, today included. Starting: days until it starts. Finished: days since
   * it finished.
   */
  days: number;
};

export type TodayReading = {
  /** Today as a program day: below 1 before it starts, past its end once it is over. */
  day: number;
  endDay: number;
  /** What the whole program should have done by the end of today, 0–100, and its amount. */
  programmed: { cumulative: number; amount: number | null };
  groups: Record<TodayGroup, TodayItem[]>;
};

function itemOf(activity: ProgramActivity, day: number): { group: TodayGroup; item: TodayItem } {
  const end = activityEndDay(activity);
  const share = cumulativeAt(activity, day);
  if (end < day) return { group: 'terminada', item: { activity, share, days: day - end } };
  if (activity.startDay <= day) {
    return { group: 'en-curso', item: { activity, share, days: end - day + 1 } };
  }
  const days = activity.startDay - day;
  return { group: days <= LOOK_AHEAD_DAYS ? 'pronto' : 'despues', item: { activity, share, days } };
}

/** Critical ones first, then by `key`. */
function byCriticalThen(key: (item: TodayItem) => number) {
  return (a: TodayItem, b: TodayItem) =>
    Number(isCritical(b.activity)) - Number(isCritical(a.activity)) || key(a) - key(b);
}

/**
 * The program read against today, for the residente: what is under way (what finishes first,
 * critical first), what starts within two weeks (soonest first, critical first), what comes
 * later, and what the program has finished (latest first). Every activity is in one group.
 */
export function readToday(program: WorkProgram, day: number): TodayReading {
  const groups: Record<TodayGroup, TodayItem[]> = {
    'en-curso': [],
    pronto: [],
    despues: [],
    terminada: [],
  };
  for (const activity of program.activities) {
    const { group, item } = itemOf(activity, day);
    groups[group].push(item);
  }
  groups['en-curso'].sort(byCriticalThen((item) => item.days));
  groups.pronto.sort(byCriticalThen((item) => item.days));
  groups.despues.sort((a, b) => a.days - b.days);
  groups.terminada.sort((a, b) => a.days - b.days);
  return { day, endDay: programEndDay(program), programmed: programmedAt(program, day), groups };
}
