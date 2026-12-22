import { normalized } from '../lib/text';
import { activityEndDay, programEndDay, type WorkProgram } from './program';

/** How one activity changed from the revision in force to a new one. */
export type ActivityChange =
  /** It ends `days` later (positive) or earlier (negative). */
  | { name: string; kind: 'moved'; days: number }
  | { name: string; kind: 'added' }
  | { name: string; kind: 'removed' };

/** What a new revision changes against the one in force: its last day and its activities. */
export type RevisionChanges = {
  endDay: { from: number; to: number };
  activities: ActivityChange[];
};

/**
 * Compares a new revision with the one in force: activities that end on another day, in the new
 * revision's order, then those it adds and those it no longer has. Activities are matched by name,
 * whatever its accents, capitals and spaces.
 */
export function compareRevisions(inForce: WorkProgram, next: WorkProgram): RevisionChanges {
  const before = new Map(
    inForce.activities.map((activity) => [normalized(activity.name), activity]),
  );
  const after = new Set(next.activities.map((activity) => normalized(activity.name)));
  const activities: ActivityChange[] = [];
  for (const activity of next.activities) {
    const previous = before.get(normalized(activity.name));
    if (!previous) {
      activities.push({ name: activity.name, kind: 'added' });
      continue;
    }
    const days = activityEndDay(activity) - activityEndDay(previous);
    if (days !== 0) activities.push({ name: activity.name, kind: 'moved', days });
  }
  for (const activity of inForce.activities) {
    if (!after.has(normalized(activity.name)))
      activities.push({ name: activity.name, kind: 'removed' });
  }
  return { endDay: { from: programEndDay(inForce), to: programEndDay(next) }, activities };
}
