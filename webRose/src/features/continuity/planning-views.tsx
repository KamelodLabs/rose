import { createPortal } from 'react-dom';
import { usePage } from './window';
import { useEffect, useRef, useState } from 'react';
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
function Collection({ rows, open, label }: Props & { label: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [active, show] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (active && node && !node.open) {
      if (node.showModal) node.showModal();
      else node.open = true;
      node.querySelector('input')?.focus();
    }
  }, [active]);
  const [query, set] = useState('');
  const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const needle = normalize(query.trim());
  const matches = needle
    ? rows.filter((t) => normalize([t.title, t.owner, t.plan?.front].join(' ')).includes(needle))
    : rows;
  const page = usePage(matches, 'Actividades de ' + label, needle);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [page.offset, needle]);
  function dismiss() {
    ref.current?.close?.();
    show(false);
  }
  function pick(task: Activity) {
    dismiss();
    open(task);
  }
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={'Ver ' + rows.length + ' actividades · ' + label}
        className="rounded-lg p-2 text-sm font-semibold underline"
        onClick={() => show(true)}
      >
        Ver las {rows.length}
      </button>
      {active &&
        createPortal(
          <dialog
            ref={ref}
            aria-label={label}
            onClose={() => show(false)}
            className="m-auto w-[min(34rem,94vw)] max-h-[85dvh] rounded-xl bg-canvas text-ink backdrop:bg-black/40"
          >
            <header className="sticky top-0 grid gap-2 bg-canvas p-4 border-b border-line">
              <div className="flex items-center justify-between gap-2">
                <strong>
                  {label} · {rows.length}
                </strong>
                <button className="p-2" onClick={dismiss}>
                  Cerrar
                </button>
              </div>
              <input
                aria-label="Buscar en actividades"
                className="border border-line rounded-lg p-2 bg-raised"
                placeholder="Actividad, responsable o frente"
                value={query}
                onChange={(e) => {
                  set(e.target.value);
                }}
              />
              {page.controls}
            </header>
            <div className="grid gap-2 p-4">
              {!matches.length && <p role="status">Sin coincidencias en este grupo.</p>}
              {page.items.map((task) => (
                <Card key={task.id} task={task} open={pick} />
              ))}
            </div>
          </dialog>,
          document.body,
        )}
    </>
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
            {tasks.length > 8 && <Collection label={label} rows={tasks} open={open} />}
            {tasks.slice(0, 8).map((task) => (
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
              {items.slice(0, 2).map((t) => (
                <button key={t.id} onClick={() => open(t)}>
                  {t.blocked ? 'Bloqueada · ' : ''}
                  {t.title}
                </button>
              ))}
              {items.length > 2 && (
                <Collection
                  label={new Date(date + 'T00:00:00Z').toLocaleDateString('es-MX', {
                    dateStyle: 'long',
                    timeZone: 'UTC',
                  })}
                  rows={items}
                  open={open}
                />
              )}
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
          {byDate.get('')!.length > 8 && (
            <Collection label="Sin fecha" rows={byDate.get('')!} open={open} />
          )}
          {byDate
            .get('')!
            .slice(0, 8)
            .map((t) => (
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
