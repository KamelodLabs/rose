import { getActiveProject } from '@/features/projects';
import { getActivityOptions, todayIso } from '@/features/schedule';
import { getIssues } from '@/features/evidence';
import type { Workspace } from './journal';

export async function workspace(): Promise<Workspace | null> {
  const project = await getActiveProject();
  if (!project) return null;
  const { id, name } = project;
  const [activities, issues] = await Promise.all([
    getActivityOptions(id, todayIso()),
    getIssues(id),
  ]);
  return {
    id,
    name,
    activities,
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
