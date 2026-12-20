'use client';
import { useShelf } from '@/shared/lib/use-shelf';
import type { WorkProgram, ProgramActivity } from '../model/program';
import { ProgramToday } from './program-today';

type WorkingPlan = {
  start: string;
  tasks: Pick<ProgramActivity, 'id' | 'name' | 'startDay' | 'durationDays'>[];
};
export function project(source: WorkProgram, plan: WorkingPlan): WorkProgram {
  const baseline = new Map(source.activities.map((row) => [row.id, row]));
  const activities = plan.tasks.map((row) => {
    const before = baseline.get(row.id);
    const plannedProgress =
      before && before.startDay === row.startDay && before.durationDays === row.durationDays
        ? before.plannedProgress
        : [];
    return {
      code: null,
      parentId: null,
      floatDays: null,
      predecessors: [],
      cost: null,
      ...before,
      ...row,
      plannedProgress,
    };
  });
  const totalDays = activities.reduce(
    (n, t) => Math.max(n, t.startDay + Math.ceil(t.durationDays) - 1),
    1,
  );
  return {
    ...source,
    activities,
    calendar: { ...source.calendar, totalDays, startsOn: plan.start || null },
  };
}
type Props = { source: WorkProgram; scope: string; today: string };
export function WorkingToday({ source, scope, today }: Props) {
  const { data } = useShelf<{ plan: WorkingPlan }[]>('planning/' + scope, []);
  const current = data[0]?.plan;
  return (
    <>
      {current ? (
        <p className="bg-context px-4 py-3 text-sm text-on-context">
          Plan local V{data.length} · Fechas actualizadas para hoy y los próximos 14 días. La ruta
          crítica corresponde al archivo de origen.
        </p>
      ) : null}
      <ProgramToday program={current ? project(source, current) : source} today={today} />
    </>
  );
}
