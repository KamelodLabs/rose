import { reasons } from '@rose/plan-review';
import { useState } from 'react';
import { AgentOrb } from '@/shared/ui/agent-orb';
import type { Activity } from '@/shared/continuity/project';

export function localDay() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
export function attention(task: Activity, today: string) {
  return reasons(task, today, 'all')[0] ?? '';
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
  const count = pending.length;
  const breakdown = new Map<string, number>();
  for (const t of pending)
    for (const label of reasons(t, today, 'all'))
      breakdown.set(label, (breakdown.get(label) ?? 0) + 1);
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
                {Array.from(breakdown, ([label, n]) => label + ' · ' + n).join('   /   ')}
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
