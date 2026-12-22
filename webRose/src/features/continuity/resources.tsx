import { useState } from 'react';
import Link from 'next/link';
import {
  calendarBookings,
  conflicts,
  resourceNames,
  resourceScan,
  resourceSummary,
} from '@rose/plan-review';
import { shift, booking } from '@/shared/continuity/calendar';
import { displayDate } from '@/shared/continuity/display';
import type { Activity, Turn } from '@/shared/continuity/project';
import { Button } from '@/shared/ui/button';
import { lengthOf } from './plan';
import { usePage } from './window';
function freeDate(t: Activity, tasks: Activity[]) {
  if (!t.due) return '';
  try {
    const groups = calendarBookings(tasks.map(booking));
    let due = t.due;
    for (let i = 0; i <= tasks.length; i++) {
      const hits = conflicts(booking({ ...t, due }), groups);
      if (!hits.length) return due;
      const release = hits.reduce((last, h) => (last > h.other.due ? last : h.other.due), '');
      due = shift(t, release, lengthOf(t));
    }
  } catch {
    return '';
  }
  return '';
}
type Editor = { tasks: Activity[]; draft: Activity; patch: (next: Partial<Activity>) => void };
export function Resources({ tasks, draft, patch }: Editor) {
  const [text, set] = useState(draft.plan?.resources?.join(', ') ?? '');
  const groups = calendarBookings(tasks.map(booking));
  const hits = conflicts(booking(draft), groups);
  const date = hits.length ? freeDate(draft, tasks) : '';
  return (
    <section className="col-span-full grid gap-2 text-sm">
      <label>
        Equipos y cuadrillas
        <input
          value={text}
          className="mt-1 w-full rounded-control border border-line bg-canvas px-3 py-2"
          placeholder="Grúa 1, Cuadrilla B"
          maxLength={400}
          onChange={(e) => {
            set(e.target.value);
            patch({ plan: { ...draft.plan, resources: resourceNames(e.target.value) } });
          }}
        />
      </label>
      <p className="text-xs text-muted">
        Separa con comas. Cada nombre reserva una unidad en los días laborables de la actividad.
      </p>
      {hits.length > 0 && (
        <div role="alert" className="grid gap-2 rounded-control border border-line bg-canvas p-3">
          <strong>Recurso ocupado</strong>
          {hits.slice(0, 4).map((h) => (
            <p key={h.other.id + h.resource}>
              {h.resource} · {h.other.title} · {displayDate(h.date)}
            </p>
          ))}
          {hits.length > 4 && <span>{hits.length - 4} conflictos más</span>}
          {date && (
            <Button type="button" variant="secondary" onClick={() => patch({ due: date })}>
              Probar fin el {displayDate(date)}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
export function ResourceResult({ tasks, turn }: { tasks: Activity[]; turn: Turn }) {
  const scan = resourceScan(tasks.map(booking), turn.scope === 'task' ? turn.taskId : undefined);
  const page = usePage(scan.issues, 'Conflictos de recursos', turn.created);
  return (
    <article className="studio-result grid gap-3" tabIndex={-1}>
      <h3 className="font-semibold">{resourceSummary(scan)}</h3>
      {turn.body.startsWith('Al consultar') &&
        turn.body !== 'Al consultar · ' + resourceSummary(scan) && <p>{turn.body}</p>}
      <p className="text-sm text-muted">
        Programa vigente · Primera coincidencia laborable por pareja de actividades. No incluye
        hitos ni trabajo terminado.
      </p>
      {page.controls}
      {page.items.map(({ task, other, resource, date }) => (
        <section
          className="grid gap-1 border-t border-line py-2"
          key={JSON.stringify([task.id, other.id, resource])}
        >
          <strong>
            {resource} · {displayDate(date)}
          </strong>
          {[task, other].map((t) => (
            <Link
              className="py-1 underline"
              key={t.id}
              href={'/programa?tarea=' + encodeURIComponent(t.id)}
            >
              {t.title} · {displayDate(t.from)} – {displayDate(t.due)} →
            </Link>
          ))}
        </section>
      ))}
    </article>
  );
}
