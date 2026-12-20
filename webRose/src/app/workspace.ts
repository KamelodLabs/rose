import { getActiveProject } from '@/features/projects';
import {
  getActivityOptions,
  getProgramView,
  compareRevisions,
  todayIso,
} from '@/features/schedule';
import { getIssues } from '@/features/evidence';
import type { Workspace } from './journal';

export async function workspace(): Promise<Workspace | null> {
  const project = await getActiveProject();
  if (!project) return null;
  const { id, name } = project;
  const [activities, issues, { revision, previous, currentId, programs }] = await Promise.all([
    getActivityOptions(id, todayIso()),
    getIssues(id),
    getProgramView(id),
  ]);
  return {
    id,
    name,
    activities,
    today: todayIso(),
    plan: revision
      ? {
          scope: currentId + ':' + revision.revision,
          start: revision.program.calendar.startsOn,
          name: programs.find((p) => p.id === currentId)?.name,
          title: revision.fileName + ' · R' + revision.revision + ' · ' + revision.status,
          days: revision.program.calendar.totalDays,
          rows: revision.program.activities.map(
            ({ id, name, startDay, durationDays, predecessors }) => ({
              id,
              after: predecessors
                .filter((p) => p.type === 'FS' && p.lagDays === 0)
                .map((p) => p.activityId),
              name,
              startDay,
              durationDays,
            }),
          ),
          changes: previous ? compareRevisions(previous, revision.program) : undefined,
        }
      : undefined,
    issues: issues.map(({ number, title, status, place, assignee, events }) => ({
      number,
      title,
      status,
      place,
      assignee,
      photos: events.flatMap((e) => e.photos.map((p) => p.id)),
    })),
  };
}
