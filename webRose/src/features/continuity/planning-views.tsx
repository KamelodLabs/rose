import { useState } from 'react';
import type { Activity } from '@/shared/continuity/project';
type Props = { rows: Activity[]; open: (task: Activity) => void };
export type Mode = 'Gantt' | 'Tabla' | 'Tablero' | 'Calendario';
export function Modes({ mode, choose }: { mode: Mode; choose: (v: Mode) => void }) {
  return (
    <div className="plan-tabs" role="group" aria-label="Vista del programa">
      {(['Gantt', 'Tabla', 'Tablero', 'Calendario'] as const).map((m) => (
        <button key={m} aria-pressed={mode === m} onClick={() => choose(m)}>
          {m}
        </button>
      ))}
    </div>
  );
}
function cardState(t: Activity) {
  if (t.done) return 'Terminadas';
  if (t.blocked) return 'Bloqueadas';
  return t.due ? 'Programadas' : 'Sin fecha';
}
function Card({ task, open }: { task: Activity; open: Props['open'] }) {
  return (
    <button
      className="grid w-full gap-1 rounded-lg border border-line bg-canvas p-3 text-left text-sm hover:border-current"
      onClick={() => open(task)}
    >
      <strong>{task.title}</strong>
      <span className="text-xs text-muted">
        {task.owner || 'Sin responsable'} · {task.due || 'Sin fecha'}
      </span>
      {task.plan?.front && <span className="text-xs">{task.plan.front}</span>}
    </button>
  );
}
function Board({ rows, open }: Props) {
  return (
    <div className="program-board">
      {['Sin fecha', 'Programadas', 'Bloqueadas', 'Terminadas'].map((label) => {
        const tasks = rows.filter((t) => cardState(t) === label);
        return (
          <section key={label} className="grid content-start gap-2 rounded-xl bg-raised p-3">
            <h3 className="text-sm font-semibold">
              {label} · {tasks.length}
            </h3>
            {tasks.map((task) => (
              <Card key={task.id} task={task} open={open} />
            ))}
          </section>
        );
      })}
    </div>
  );
}
const monthName = new Intl.DateTimeFormat('es-MX', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
function Calendar({ rows, open }: Props) {
  const dated = rows.filter((t) => t.due).sort((a, b) => a.due.localeCompare(b.due));
  const [month, set] = useState(() => (dated[0]?.due || new Date().toISOString()).slice(0, 7));
  const first = new Date(month + '-01T00:00:00Z');
  const offset = (first.getUTCDay() + 6) % 7;
  function move(n: number) {
    const next = new Date(first);
    next.setUTCMonth(next.getUTCMonth() + n);
    set(next.toISOString().slice(0, 7));
  }
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  const byDate = new Map<string, Activity[]>();
  for (const task of rows) {
    const day = byDate.get(task.due) ?? [];
    day.push(task);
    byDate.set(task.due, day);
  }
  return (
    <section className="grid gap-2">
      <header className="flex flex-wrap items-center gap-3 text-sm">
        <strong>Fechas de fin</strong>
        <button className="p-2" aria-label="Mes anterior" onClick={() => move(-1)}>
          ←
        </button>
        <span aria-live="polite">{monthName.format(first)}</span>
        <button className="p-2" aria-label="Mes siguiente" onClick={() => move(1)}>
          →
        </button>
        <button onClick={() => set(new Date().toISOString().slice(0, 7))}>Hoy</button>
      </header>
      <div className="program-month">
        {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((day) => (
          <strong key={day}>{day}</strong>
        ))}
        {Array.from({ length: last.getUTCDate() }, (_, i) => {
          const date = month + '-' + String(i + 1).padStart(2, '0');
          const items = byDate.get(date) ?? [];
          return (
            <div
              key={date}
              style={{ gridColumnStart: i === 0 ? offset + 1 : undefined }}
              data-empty={!items.length}
            >
              <time dateTime={date}>{i + 1}</time>
              {items.map((t) => (
                <button key={t.id} onClick={() => open(t)}>
                  {t.blocked ? 'Bloqueada · ' : ''}
                  {t.title}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      {!dated.some((t) => t.due.startsWith(month)) && (
        <p className="text-sm text-muted">Sin vencimientos este mes.</p>
      )}
      {byDate.has('') && (
        <details>
          <summary>Sin fecha · {byDate.get('')!.length}</summary>
          {byDate.get('')!.map((t) => (
            <Card key={t.id} task={t} open={open} />
          ))}
        </details>
      )}
    </section>
  );
}
export function PlanningView({
  mode,
  rows,
  open,
  children,
}: Props & { mode: Mode; children: React.ReactNode }) {
  if (mode === 'Tablero') return <Board rows={rows} open={open} />;
  if (mode === 'Calendario') return <Calendar rows={rows} open={open} />;
  return children;
}
