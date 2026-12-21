import { useState } from 'react';
import { AgentOrb } from '@/shared/ui/agent-orb';
import type { Activity } from '@/shared/continuity/project';

export function localDay() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
export function attention(task: Activity, today: string) {
  if (task.done) return '';
  if (task.blocked) return 'Bloqueada';
  if (!task.due) return 'Sin fecha';
  if (task.due < today) return 'Vencida';
  if (task.baseline && task.due > task.baseline) return 'Fuera de línea base';
  return '';
}
type Props = {
  tasks: Activity[];
  today: string;
  critical: Set<string>;
  review: () => void;
  open: (t: Activity) => void;
};
export function PlanBrief({ tasks, today, critical, review, open }: Props) {
  const [shown, show] = useState(false);
  const pending = tasks.filter((t) => attention(t, today));
  const blocked = pending.filter((t) => t.blocked).length;
  const late = pending.filter((t) => attention(t, today) === 'Vencida').length;
  const count = pending.length;
  const slipped = pending.filter((t) => attention(t, today) === 'Fuera de línea base').length;
  const message =
    count === 1 ? '1 actividad requiere revisión' : count + ' actividades requieren revisión';
  const ordered = pending.sort(
    (a, b) =>
      Number(critical.has(b.id)) - Number(critical.has(a.id)) ||
      Number(b.blocked) - Number(a.blocked) ||
      (a.due || '9999').localeCompare(b.due || '9999'),
  );
  return (
    <header className="workday-title program-brief">
      <h1>Programa</h1>
      <span className="text-sm text-muted">
        {tasks.length} {tasks.length === 1 ? 'actividad' : 'actividades'}
      </span>
      {count > 0 && (
        <details
          onToggle={(e) => show(e.currentTarget.open)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.currentTarget.open = false;
              e.currentTarget.querySelector('summary')?.focus();
            }
          }}
        >
          <summary>
            <AgentOrb size={26} label="" />
            <strong>Dosp</strong> {message}
            <span aria-hidden>⌄</span>
          </summary>
          {shown && (
            <section>
              <h2 className="font-semibold">Revisión del programa</h2>
              <p className="my-2 text-xs text-muted">
                {blocked} bloqueadas · {late} vencidas ·{' '}
                {pending.filter((t) => !t.due && !t.blocked).length} sin fecha
                {slipped > 0 && ' · ' + slipped + ' fuera de línea base'}
              </p>
              {ordered.slice(0, 5).map((t) => (
                <button
                  key={t.id}
                  onClick={(e) => {
                    const panel = e.currentTarget.closest('details')!;
                    panel.open = false;
                    panel.querySelector('summary')?.focus();
                    open(t);
                  }}
                >
                  <strong>{t.title}</strong>
                  <span>
                    {attention(t, today)}
                    {critical.has(t.id) ? ' · Ruta crítica' : ''}
                  </span>
                </button>
              ))}
              <button
                onClick={(e) => {
                  e.currentTarget.closest('details')!.open = false;
                  review();
                }}
              >
                Revisar en el programa →
              </button>
            </section>
          )}
        </details>
      )}
    </header>
  );
}
