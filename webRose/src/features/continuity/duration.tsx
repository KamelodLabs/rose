import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { shift, start } from '@/shared/continuity/calendar';
import { displayDate } from '@/shared/continuity/display';
import type { Activity } from '@/shared/continuity/project';
import { calculate, iso, lengthOf, reviseDates } from './plan';
import { Comparison, ScenarioImpact } from './batch';

type Change = { task: Activity; days: string; original: string };
function preview(tasks: Activity[], draft: Change) {
  try {
    if (draft.original !== JSON.stringify(tasks))
      return { error: 'El programa cambió. Descarta esta edición y revisa las fechas actuales.' };
    const { task } = draft;
    const duration = Number(draft.days);
    if (!Number.isInteger(duration) || duration < 1 || duration > 3650)
      return { error: 'Escribe entre 1 y 3650 días completos.' };
    const due = task.due ? shift(task, start(task), duration - 1) : '';
    const next = reviseDates(tasks, { ...task, duration, due });
    const locked = next.find((r, i) => r.done && r.due !== tasks[i]?.due);
    if (locked) return { error: 'El cambio movería una actividad terminada: ' + locked.title };
    return { next, axis: calculate(next) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
export function useDuration(tasks: Activity[], save: (rows: Activity[]) => void) {
  const [draft, set] = useState<Change>();
  const result = draft ? preview(tasks, draft) : undefined;
  const next = result?.next;
  const changes = new Map<string, Activity>();
  next?.forEach((t, i) => {
    if (t.due !== tasks[i]!.due || t.duration !== tasks[i]!.duration) changes.set(t.id, t);
  });
  function apply() {
    if (next && changes.size) {
      save(next);
      set(undefined);
    }
  }
  function discard() {
    set(undefined);
  }
  function change(task: Activity, days: string) {
    if (days === String(lengthOf(task))) return discard();
    set({ task: draft?.task ?? task, days, original: draft?.original ?? JSON.stringify(tasks) });
  }
  return { draft, change, discard, apply, changes, result };
}
type Session = ReturnType<typeof useDuration>;
export function Duration({
  task,
  session,
  locked,
}: {
  task: Activity;
  session: Session;
  locked?: boolean;
}) {
  if (task.milestone) return <span className="text-xs text-muted">Hito</span>;
  if (task.done || locked) return <span className="text-xs text-muted">{lengthOf(task)} d</span>;
  const active = session.draft?.task.id === task.id;
  return (
    <label className="schedule-duration">
      <input
        aria-label={'Duración de ' + task.title}
        type="number"
        min={1}
        max={3650}
        inputMode="numeric"
        aria-invalid={active && !!session.result?.error}
        disabled={!!session.draft && !active}
        value={active ? session.draft?.days : lengthOf(task)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => session.change(task, e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            session.apply();
          }
          if (e.key === 'Escape') {
            e.stopPropagation();
            session.discard();
          }
        }}
      />{' '}
      d
    </label>
  );
}
export function DurationReview({ session, tasks }: { session: Session; tasks: Activity[] }) {
  const { draft, result, changes } = session;
  if (!draft || !result) return null;
  const row = changes.get(draft.task.id);
  return (
    <section
      aria-label="Vista previa de duración"
      className="duration-review rounded-control border border-line bg-raised p-3 text-sm"
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 grow" role="status">
          <strong className="block break-words">
            {draft.task.title} · {lengthOf(draft.task)} → {draft.days || '…'} d
          </strong>
          {result.error && <span role="alert">{result.error}</span>}
          {row && (
            <span>
              Inicio {displayDate(start(row))} · Fin {displayDate(draft.task.due)} →{' '}
              {displayDate(row.due)}
            </span>
          )}
        </div>
        <Button size="sm" variant="secondary" onClick={session.discard}>
          Descartar
        </Button>
        <Button size="sm" disabled={!row} onClick={session.apply}>
          Aplicar duración
        </Button>
      </div>
      {result.next && row && (
        <details>
          <summary className="cursor-pointer py-2">
            {changes.size === 2 ? '1 sucesora afectada' : changes.size - 1 + ' sucesoras afectadas'}{' '}
            · Fin de obra{' '}
            {result.axis.critical.size ? displayDate(iso(result.axis.end)) : 'Sin fecha'} · Ver
            impacto
          </summary>
          <ScenarioImpact tasks={tasks} next={result.next} />
          <Comparison tasks={tasks} next={result.next} selected={[row.id]} />
        </details>
      )}
    </section>
  );
}
