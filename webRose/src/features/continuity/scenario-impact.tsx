import { displayDate } from '@/shared/continuity/display';
import type { Activity } from '@/shared/continuity/project';
import { calculate, iso } from './plan';
export function ScenarioImpact({ tasks, next }: { tasks: Activity[]; next: Activity[] }) {
  const before = calculate(tasks),
    after = calculate(next);
  const changed = next.filter((t, i) => t.due !== tasks[i]?.due);
  const entered = next.filter((t) => after.critical.has(t.id) && !before.critical.has(t.id));
  const left = tasks.filter((t) => before.critical.has(t.id) && !after.critical.has(t.id));
  if (!changed.length) return null;
  return (
    <section className="rounded-control bg-raised p-3" aria-label="Impacto del escenario">
      <strong>
        {changed.length === 1
          ? '1 actividad con cambio de fecha'
          : changed.length + ' actividades con cambio de fecha'}
      </strong>
      <p>
        Fin de obra: {before.critical.size ? displayDate(iso(before.end)) : 'Sin fecha'} →{' '}
        {after.critical.size ? displayDate(iso(after.end)) : 'Sin fecha'}
      </p>
      {!!entered.length && <p>Entran en ruta crítica: {entered.map((t) => t.title).join(', ')}</p>}
      {!!left.length && <p>Salen de ruta crítica: {left.map((t) => t.title).join(', ')}</p>}
    </section>
  );
}
