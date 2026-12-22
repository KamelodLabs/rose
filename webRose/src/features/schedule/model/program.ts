/**
 * The normalized master schedule ("programa de obra"): the only shape the Gantt reads, whatever
 * file it came from. Contract: docs/product/05-programa-de-obra.md.
 */

export type ProgramPeriod = { label: string; fromDay: number; toDay: number };

/** Programmed progress of an activity: the share done (0 to 1) by the end of `day`. */
export type ProgressPoint = { day: number; cumulative: number };

/** Finish-to-start and friends, as in MS Project (FC, CC, FF, CF in Spanish). */
export type ActivityDependency = {
  activityId: string;
  type: 'FS' | 'SS' | 'FF' | 'SF';
  lagDays: number;
};

export type ProgramActivity = {
  id: string;
  /** Clave or WBS code, when the file has one. */
  code: string | null;
  name: string;
  /** Partida that holds this concepto, when the file nests them. */
  parentId: string | null;
  /** 1-based day of the program. */
  startDay: number;
  durationDays: number;
  /** Days the activity can slip without moving the end; `null` when the file does not say. */
  floatDays: number | null;
  predecessors: ActivityDependency[];
  cost: number | null;
  /** Empty means progress is spread evenly over the duration. */
  plannedProgress: ProgressPoint[];
};

export type ProgramWarning = {
  level: 'info' | 'warning';
  code: string;
  /** Cell of the source file, such as `C13`. */
  cell: string | null;
  message: string;
};

export type ProgramCalendar = {
  totalDays: number;
  /** ISO date of day 1; `null` until someone sets it, since the files carry no dates. */
  startsOn: string | null;
  dayKind: 'natural';
  periods: ProgramPeriod[];
};

export type WorkProgram = {
  calendar: ProgramCalendar;
  activities: ProgramActivity[];
  warnings: ProgramWarning[];
};

/** Whether the file's own period totals agree with what was read from its bars and percentages. */
export type ProgramCheck = {
  periodSums: 'match' | 'mismatch' | 'absent';
  largestGap: number;
};

/**
 * Where a revision stands (DEC-027): a draft that does not count yet, the one in force that the
 * field is measured against, or one that was in force until another replaced it.
 */
export type RevisionStatus = 'borrador' | 'vigente' | 'anterior';

/** Why a program was closed (DEC-027): its work is done, or it no longer applies. */
export type ClosingReason = 'concluido' | 'sin-efecto';

/** One upload of a program, without its activities: what its history lists. */
export type RevisionSummary = {
  revision: number;
  status: RevisionStatus;
  fileName: string;
  importedAt: string;
  /** ISO date of day 1, when the revision has one. */
  startsOn: string | null;
  /** When it became the one in force; `null` while it is a draft. */
  activatedAt: string | null;
  /** Why it replaced the revision in force before it; `null` when it replaced none. */
  reason: string | null;
  check: ProgramCheck;
};

export type ProgramRevision = RevisionSummary & { program: WorkProgram };

/**
 * One of the obra's programs (DEC-020): it has its own name and revisions, independent of the
 * others, such as a general program and one for the installations. It is a draft until one of its
 * revisions is activated, in force from then on, and closed at the end (DEC-027).
 */
export type ProgramSummary = {
  id: string;
  name: string;
  state: 'borrador' | 'vigente' | 'cerrado';
  /** Why it was closed; `null` while it is open. */
  closing: ClosingReason | null;
  /** Its latest revision's number and when that was uploaded. */
  revision: number;
  importedAt: string;
};

/** What the Programa page shows: the obra's programs and a revision of the one in view. */
export type ProgramView = {
  previous?: WorkProgram;
  programs: ProgramSummary[];
  /** The program in view; `null` while the obra has none. */
  currentId: string | null;
  /** The revisions of the program in view, newest first. */
  revisions: RevisionSummary[];
  /** The revision in view: the one asked for, otherwise the one in force, otherwise the draft. */
  revision: ProgramRevision | null;
};

export type CurveStep = {
  period: ProgramPeriod;
  /** Programmed progress of the whole program at the end of the period, 0 to 100. */
  cumulative: number;
  /** Amount programmed within the period; `null` when the curve is weighted by duration. */
  amount: number | null;
};

export function activityEndDay(activity: ProgramActivity): number {
  return activity.startDay + Math.ceil(activity.durationDays) - 1;
}

/** Last day the activity may finish without delaying the program, when its float is known. */
export function latestFinishDay(activity: ProgramActivity): number | null {
  return activity.floatDays === null ? null : activityEndDay(activity) + activity.floatDays;
}

/** With float painted in the file, an activity without float is on the critical path. */
export function isCritical(activity: ProgramActivity): boolean {
  return activity.floatDays === 0;
}

/** Programmed share (0 to 1) of an activity done by the end of `day`, linear between points. */
export function cumulativeAt(activity: ProgramActivity, day: number): number {
  const points =
    activity.plannedProgress.length > 0
      ? activity.plannedProgress
      : [{ day: activityEndDay(activity), cumulative: 1 }];
  let previous: ProgressPoint = { day: activity.startDay - 1, cumulative: 0 };
  for (const point of points) {
    if (day <= point.day) {
      const span = point.day - previous.day;
      const share = span > 0 ? Math.max(0, (day - previous.day) / span) : 1;
      return previous.cumulative + (point.cumulative - previous.cumulative) * share;
    }
    previous = point;
  }
  return previous.cumulative;
}

/** Cost weights when every activity has a cost, otherwise duration weights. */
function weights(activities: ProgramActivity[]): { byCost: boolean; values: number[] } {
  const byCost = activities.length > 0 && activities.every((activity) => (activity.cost ?? 0) > 0);
  return {
    byCost,
    values: activities.map((activity) => (byCost ? (activity.cost ?? 0) : activity.durationDays)),
  };
}

/**
 * Programmed progress of the whole program by the end of `day`: its share (0–100) and, when every
 * activity has a cost, the amount that share is worth.
 */
export function programmedAt(
  program: WorkProgram,
  day: number,
): { cumulative: number; amount: number | null } {
  const { byCost, values } = weights(program.activities);
  const total = values.reduce((sum, value) => sum + value, 0);
  const reached = program.activities.reduce(
    (sum, activity, index) => sum + (values[index] ?? 0) * cumulativeAt(activity, day),
    0,
  );
  return { cumulative: total > 0 ? (100 * reached) / total : 0, amount: byCost ? reached : null };
}

/** The programmed S-curve: progress of the whole program at the end of each period. */
export function programmedCurve(program: WorkProgram): CurveStep[] {
  let previous = 0;
  return program.calendar.periods.map((period) => {
    const { cumulative, amount } = programmedAt(program, period.toDay);
    const step = { period, cumulative, amount: amount === null ? null : amount - previous };
    previous = amount ?? 0;
    return step;
  });
}

export function programCost(program: WorkProgram): number | null {
  const costs = program.activities.map((activity) => activity.cost);
  return costs.every((cost) => cost !== null)
    ? costs.reduce<number>((sum, cost) => sum + (cost ?? 0), 0)
    : null;
}

export function programEndDay(program: WorkProgram): number {
  return program.activities.reduce((end, activity) => Math.max(end, activityEndDay(activity)), 0);
}
