'use client';
import type { Workspace } from '../journal';
import { calendar, end, type Plan } from './planning';
import { useShelf } from './shelf';
export function baseline(work: Workspace): Plan {
  const source = work.plan;
  return {
    start: source?.start ?? '',
    tasks: (source?.rows ?? []).map((row, i) => ({
      ...row,
      id: row.id ?? String(i),
      owner: '',
      after: row.after ?? [],
    })),
  };
}
export const branch = (work: Workspace) =>
  'planning/' + work.id + '/' + (work.plan?.scope ?? 'local');
export type Edition = { plan: Plan; at: string; label: string };
export function useEditions(work: Workspace) {
  return useShelf<Edition[]>(branch(work), []);
}
function overlay(work: Workspace, plan: Plan) {
  const name = work.plan?.name || 'Programa local';
  const today = new Date();
  const day =
    today.getFullYear() +
    '-' +
    String(today.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(today.getDate()).padStart(2, '0');
  const activities = plan.tasks.map((row) => ({
    name: row.name,
    program: name,
    critical: work.activities.some((a) => a.program === name && a.name === row.name && a.critical),
    underWay:
      !!plan.start &&
      calendar(plan.start, row.startDay) <= day &&
      calendar(plan.start, end(row)) >= day,
  }));
  return {
    ...work,
    activities: [...activities, ...work.activities.filter((a) => a.program !== name)],
  };
}
export function useLocalPlan<T extends Workspace | null>(source: T): T {
  const current = useShelf<Edition[]>(source ? branch(source) : 'none', []).data[0];
  if (!source || !current) return source;
  return overlay(source, current.plan) as T;
}
