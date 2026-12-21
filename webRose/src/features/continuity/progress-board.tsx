import Link from 'next/link';
import { useMemo } from 'react';
import {
  difference,
  progressFilters,
  includesProgress,
  type Focus,
} from '@rose/plan-review/progress';
import { progressAt } from '@/shared/continuity/calendar';
import { displayDate, measure, reviewState } from '@/shared/continuity/display';
import type { SharedProject } from '@/shared/continuity/project';
import { percentage } from '@/shared/continuity/ledger';
import { usePage, useViewValue } from './window';

type Metric = ReturnType<typeof progressAt>[number];
function Sources({ metric, day }: { metric: Metric; day: string }) {
  const page = usePage(metric.rows.slice(2), 'Registros de ' + metric.task.title, day);
  if (!metric.rows.length)
    return <span className="col-span-full text-xs text-muted">Sin reportes al corte</span>;
  function source(r: Metric['rows'][number]) {
    const status = reviewState({
      ...r,
      reviews: r.reviews?.filter((v) =>
        v.date.length === 10 ? v.date <= day : new Date(v.date).toLocaleDateString('sv-SE') <= day,
      ),
    });
    return (
      <Link
        key={r.id}
        href={'/evidencia#' + r.id}
        className="py-1.5 text-sm underline underline-offset-4"
        title={displayDate(r.date) + ' · ' + r.note}
      >
        {measure(r)} · {status}
      </Link>
    );
  }
  return (
    <div className="col-span-full flex flex-wrap items-center gap-x-4">
      {metric.rows.slice(0, 2).map(source)}
      {metric.rows.length > 2 && (
        <details className="w-full text-sm">
          <summary className="cursor-pointer py-2 text-muted">
            Más fuentes · {metric.rows.length - 2}
          </summary>
          {page.controls}
          {page.items.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 border-t border-line">
              {source(r)}
              <span>
                {displayDate(r.date)} · {r.note}
              </span>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
function Comparison({ metric, day }: { metric: Metric; day: string }) {
  const { task, actual, planned, delta, front } = metric;
  return (
    <section className="grid gap-x-4 gap-y-1 border-b border-line py-3 sm:grid-cols-[minmax(10rem,1fr)_minmax(12rem,1fr)_8rem] sm:items-center">
      <Link
        href={'/programa?tarea=' + encodeURIComponent(task.id)}
        className="grid gap-1 hover:underline"
      >
        <strong>{task.title} →</strong>
        <span className="text-xs text-muted">
          {front} · {task.owner || 'Sin asignar'}
          {task.blocked ? ' · Bloqueada' : ''}
        </span>
      </Link>
      <div className="grid gap-2 text-xs tabular-nums">
        <div className="flex justify-between gap-2">
          <span>Plan {percentage(planned)}</span>
          <span>Aprobado {percentage(actual)}</span>
        </div>
        <div className="relative h-2 rounded-full bg-ink/10" aria-hidden="true">
          {actual !== null && (
            <div
              className="h-full rounded-full bg-[var(--chart-physical)]"
              style={{ width: Math.min(100, Math.max(0, actual)) + '%' }}
            />
          )}
          {planned !== null && (
            <span
              className="absolute -top-1 h-4 w-0.5 bg-ink"
              style={{ left: Math.min(100, Math.max(0, planned)) + '%' }}
            />
          )}
        </div>
      </div>
      <span
        className={
          'pt-1 text-sm tabular-nums sm:text-right ' +
          ((delta ?? 0) < 0 ? 'font-semibold text-danger' : 'text-muted')
        }
      >
        {difference(delta)}
      </span>
      <Sources metric={metric} day={day} />
    </section>
  );
}
export function ProgressBoard({ project }: { project: SharedProject }) {
  const today = new Date().toLocaleDateString('sv-SE');
  const [date, set] = useViewValue(project.id, 'cutoff', today);
  const day = date && date <= today ? date : today;
  const [front, pick] = useViewValue(project.id, 'progress-front', '');
  const [focus, show] = useViewValue<Focus>(project.id, 'progress-focus', 'Todas');
  const metrics = useMemo(() => progressAt(project, day), [project, day]);
  const fronts = [...new Set(metrics.map((m) => m.front))].sort();
  const rows = metrics.filter(
    (m) => !front || m.front === front || m.front.startsWith(front + ' / '),
  );
  const page = usePage(
    rows.filter((m) => includesProgress(m, focus)),
    'Páginas de avance',
    JSON.stringify([front, focus, day]),
  );
  return (
    <section id="avance" className="grid min-w-0 scroll-mt-24 gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-lg font-semibold">Avance por actividad</h2>
        <div className="flex flex-wrap gap-3 text-sm">
          <label className="grid min-w-0 gap-1">
            Frente
            <select
              value={front}
              onChange={(e) => pick(e.target.value)}
              className="min-w-0 max-w-full rounded-control border border-line bg-canvas p-2"
            >
              <option value="">Todos los frentes</option>
              {fronts.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1">
            Corte de avance
            <input
              type="date"
              max={today}
              value={date}
              onChange={(e) => set(e.target.value)}
              onBlur={() => {
                if (day !== date) set(day);
              }}
              className="rounded-control border border-line bg-canvas p-2"
            />
          </label>
        </div>
      </header>
      {date > today && (
        <p role="alert" className="text-sm text-danger">
          El corte no puede ser posterior a hoy. Se muestra el avance actual.
        </p>
      )}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-control border border-line bg-line sm:grid-cols-4">
        {progressFilters.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={f === focus}
            onClick={() => show(f)}
            className="grid gap-1 bg-canvas p-3 text-left text-sm hover:bg-raised aria-pressed:bg-primary aria-pressed:text-on-primary"
          >
            {f}
            <strong className="text-xl tabular-nums">
              {rows.filter((m) => includesProgress(m, f)).length}
            </strong>
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">
        Al {displayDate(day)} · La marca vertical indica el plan y la barra, el avance aprobado.
        Diferencia en puntos porcentuales (pp). Bloqueos y responsables actuales.
      </p>
      {page.controls}
      <div>
        {page.items.map((m) => (
          <Comparison key={m.id} metric={m} day={day} />
        ))}
        {!page.items.length && <p className="py-3 text-muted">Sin actividades con esos filtros.</p>}
      </div>
    </section>
  );
}
