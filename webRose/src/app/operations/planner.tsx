'use client';
import { Inspector, TimelineBar, Connectors, calculate } from '@/features/continuity';
import { csv } from './handoff';
import { Crew, PersonPicker } from '@/shared/ui/person-picker';
import { crew, useTeam } from './team';
import { useState } from 'react';
import type { Workspace } from '../journal';
import { calendar, end, revise, changeRequest, type Plan, type Task } from './planning';
import { baseline, useEditions } from './local-plan';
import { date, stamp, text, uuid } from './shelf';
type Publish = (plan: Plan, label: string) => void;
type EditorProps = { plan: Plan; task: Task; publish: Publish; close: () => void };

function Dates({ plan, task }: Pick<EditorProps, 'plan' | 'task'>) {
  const [start, change] = useState(plan.start);
  const [offset, set] = useState(task.startDay);
  return (
    <>
      <label>
        Inicio del programa
        <input type="date" name="start" value={start} onChange={(e) => change(e.target.value)} />
      </label>
      {start ? (
        <label>
          Inicio de actividad
          <input
            type="date"
            min={start}
            max={calendar(start, 36500)}
            required
            value={calendar(start, offset)}
            onChange={(e) => {
              if (e.target.value)
                set(1 + (Date.parse(e.target.value) - Date.parse(start)) / 86400000);
            }}
          />
          <input type="hidden" name="day" value={offset} />
        </label>
      ) : (
        <label>
          Día inicial
          <input
            type="number"
            name="day"
            min={1}
            max={36500}
            required
            defaultValue={offset}
            onChange={(e) => {
              if (e.target.validity.valid) set(Number(e.target.value));
            }}
          />
        </label>
      )}
    </>
  );
}
function Draft({ plan, task, publish, close }: EditorProps) {
  const [error, warn] = useState('');
  const [preview, review] = useState<Plan>();
  function propose(f: FormData) {
    try {
      const item = {
        ...task,
        name: text(f, 'name'),
        startDay: Number(f.get('day')),
        durationDays: Number(f.get('duration')),
        owner: text(f, 'owner'),
        after: f.getAll('after').map(String),
        milestone: f.has('milestone'),
      };
      if (item.milestone) item.durationDays = 1;
      review({ start: text(f, 'start'), tasks: revise(plan.tasks, item) });
      warn('');
    } catch (e) {
      warn(e instanceof Error ? e.message : 'No se puede preparar la versión.');
    }
  }
  return (
    <form
      onChange={() => review(undefined)}
      onSubmit={(e) => {
        e.preventDefault();
        propose(new FormData(e.currentTarget));
      }}
    >
      <label>
        Nombre de actividad
        <input
          name="name"
          required
          maxLength={160}
          defaultValue={task.name}
          readOnly={plan.tasks.some((t) => t.id === task.id)}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <Dates plan={plan} task={task} />
        <label>
          Duración en días
          <input
            type="number"
            name="duration"
            min={0.01}
            max={36500}
            step="any"
            required
            defaultValue={task.durationDays}
          />
        </label>
      </div>
      <label>
        <input name="milestone" type="checkbox" defaultChecked={task.milestone} />
        Hito de un día
      </label>
      <PersonPicker label="Responsable" name="owner" initial={task.owner} />
      <details>
        <summary>Predecesoras · fin a inicio</summary>
        <div className="studio-list">
          {plan.tasks
            .filter((t) => t.id !== task.id)
            .map((t) => (
              <label className="block py-1" key={t.id}>
                <input
                  type="checkbox"
                  name="after"
                  value={t.id}
                  defaultChecked={task.after.includes(t.id)}
                />
                {t.name}
              </label>
            ))}
        </div>
      </details>
      {error && <p role="alert">{error}</p>}
      {preview ? (
        <section aria-live="polite" className="space-y-3">
          <strong>Cambios en fechas y dependencias</strong>
          <p>
            Inicio: {plan.start || 'Relativo'} → {preview.start || 'Relativo'}
          </p>
          <ul className="studio-list">
            {preview.tasks.map((t, i) => {
              const previous = plan.tasks[i];
              if (t.id !== task.id && previous?.startDay === t.startDay) return null;
              return (
                <li key={t.id}>
                  {t.name} · {previous ? calendar(plan.start, previous.startDay) : 'Nueva'} →{' '}
                  {calendar(preview.start, t.startDay)} · {t.durationDays} d
                </li>
              );
            })}
          </ul>
          <button
            data-primary=""
            type="button"
            onClick={() => publish(preview, textLabel(preview, task.id))}
          >
            Confirmar versión
          </button>
        </section>
      ) : (
        <button data-primary="">Revisar cambios</button>
      )}
      <button type="button" onClick={close}>
        Cancelar edición
      </button>
    </form>
  );
}
function textLabel(plan: Plan, id: string) {
  return plan.tasks.find((t) => t.id === id)!.name;
}
function exportView(start: string, rows: Task[]) {
  const lines = rows.map((row) =>
    [
      row.name,
      calendar(start, row.startDay),
      calendar(start, end(row)),
      row.owner || 'Sin asignar',
    ].join(' · '),
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([['Actividad · Inicio · Fin · Responsable', ...lines].join('\n')], {
      type: 'text/plain;charset=utf-8',
    }),
  );
  a.download = 'Plan de trabajo.txt';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function MobileCsv({ start, rows }: { start: string; rows: Task[] }) {
  const [message, tell] = useState('');
  let value = '';
  let error = '';
  try {
    value = csv(start, rows);
  } catch (e) {
    error = (e as Error).message;
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      tell('Copiado. En el móvil, abre Programa → Importar CSV.');
    } catch {
      tell('Selecciona y copia las filas manualmente.');
    }
  }
  return (
    <details>
      <summary>Enviar fechas al móvil</summary>
      <p>
        Fechas de término de la vista actual. En Programa móvil, elige Importar CSV. No se
        reemplazan las tareas existentes.
      </p>
      {error ? (
        <p role="status">{error}</p>
      ) : (
        <>
          <textarea
            aria-label="CSV para móvil"
            readOnly
            value={value}
            rows={4}
            onFocus={(e) => e.target.select()}
          />
          <button onClick={copy}>Copiar CSV</button>
          <p role="status">{message}</p>
        </>
      )}
    </details>
  );
}
function TaskTable({
  plan,
  rows,
  edit,
}: {
  plan: Plan;
  rows: Task[];
  edit?: (task: Task) => void;
}) {
  return (
    <div className="schedule-table" tabIndex={0} role="region" aria-label="Tabla de actividades">
      <table>
        <thead>
          <tr>
            <th>Actividad</th>
            <th>Inicio</th>
            <th>Fin</th>
            <th>Responsable</th>
            <th>Predecesoras</th>
            {edit && <th>Acción</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id}>
              <th scope="row">
                {t.name}
                {t.milestone ? ' · Hito' : ''}
              </th>
              <td>{calendar(plan.start, t.startDay)}</td>
              <td>{calendar(plan.start, end(t))}</td>
              <td>{t.owner || 'Sin asignar'}</td>
              <td>
                {t.after.map((id) => plan.tasks.find((row) => row.id === id)?.name).join(', ') ||
                  '—'}
              </td>
              {edit && (
                <td>
                  <button aria-label={'Editar ' + t.name} onClick={() => edit(t)}>
                    Editar
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function matches(t: Task, filter: string) {
  if (filter === 'Hitos') return t.milestone;
  if (filter === 'Sin asignar') return !t.owner;
  if (filter === 'Con predecesoras') return t.after.length > 0;
  return true;
}

function LocalGantt({
  plan,
  rows,
  edit,
}: {
  plan: Plan;
  rows: Task[];
  edit?: (task: Task) => void;
}) {
  const [zoom, scale] = useState(1);
  // Relative plans use an internal day origin only for arithmetic. Display and store day offsets.
  const origin = plan.start || '2000-01-01';
  const first = Date.parse(origin) / 86400000;
  const label = (day: number) => calendar(plan.start, day - first + 1);
  const activities = plan.tasks.map((t) => ({
    id: t.id,
    title: t.name,
    blocked: false,
    due: calendar(origin, end(t)),
    duration: Math.ceil(t.durationDays),
    after: t.after,
    milestone: t.milestone,
  }));
  const axis = calculate(activities);
  axis.start = first;
  axis.span = axis.end - first + 1;
  const step = Math.max(1, Math.ceil(axis.span / (4 * zoom)));
  const visible = rows.map((t) => activities.find((a) => a.id === t.id)!);
  return (
    <div className="local-chart">
      <div className="schedule-heading">
        <strong>
          {label(first)} — {label(axis.end)}
        </strong>
        <span>{axis.span} días</span>
        <div role="group" aria-label="Escala temporal">
          {[1, 2, 4].map((n) => (
            <button key={n} aria-pressed={zoom === n} onClick={() => scale(n)}>
              {n === 1 ? 'Ajustar' : n + '×'}
            </button>
          ))}
        </div>
      </div>
      <div className="schedule-scroll overflow-auto rounded-xl border border-line">
        <Connectors rows={visible} />
        <table className="schedule-table w-full text-left text-sm">
          <thead>
            <tr>
              <th>Actividad</th>
              <th>
                <div className="schedule-ruler" style={{ minWidth: zoom * 400 }}>
                  {Array.from({ length: Math.ceil(axis.span / step) }, (_, i) => (
                    <span key={i} style={{ left: (i * 100 * step) / axis.span + '%' }}>
                      {label(first + i * step)}
                    </span>
                  ))}
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t, i) => (
              <tr key={t.id} id={t.id}>
                <td>
                  <button
                    disabled={!edit}
                    aria-label={'Editar ' + t.name}
                    onClick={() => edit?.(t)}
                  >
                    <strong>{t.name}</strong>
                    <span className="block text-xs text-muted">
                      {t.owner || 'Sin asignar'} · {t.milestone ? 'Hito' : t.durationDays + ' d'}
                    </span>
                  </button>
                </td>
                <td style={{ '--step': (100 * step) / axis.span + '%' } as React.CSSProperties}>
                  <TimelineBar
                    task={visible[i]!}
                    axis={axis}
                    formatDay={label}
                    readOnly={!edit}
                    edit={(_, draft) => {
                      if (!draft) return edit?.(t);
                      const durationDays = draft.duration ?? 1;
                      const startDay = Math.max(
                        1,
                        Date.parse(draft.due) / 86400000 - first + 2 - durationDays,
                      );
                      edit?.({
                        ...t,
                        startDay,
                        durationDays:
                          durationDays === Math.ceil(t.durationDays)
                            ? t.durationDays
                            : durationDays,
                      });
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Board({ plan, edit }: { plan: Plan; edit?: (t: Task) => void }) {
  const [limit, show] = useState(8);
  const [query, search] = useState('');
  const [mode, view] = useState('Gantt');
  const [filter, choose] = useState('Todas');
  const rows = plan.tasks.filter(
    (t) =>
      matches(t, filter) && (t.name + ' ' + t.owner).toLowerCase().includes(query.toLowerCase()),
  );

  if (!plan.tasks.length) return <p>Sin actividades en este programa.</p>;
  if (mode === 'Calendario') rows.sort((a, b) => a.startDay - b.startDay);
  return (
    <>
      <div className="station-tools">
        <div role="group" aria-label="Vista" className="flex gap-1 flex-wrap">
          {['Gantt', 'Calendario', 'Lista'].map((label) => (
            <button key={label} aria-pressed={label === mode} onClick={() => view(label)}>
              {label}
            </button>
          ))}
        </div>
        <div>
          <select
            aria-label="Filtrar actividades"
            value={filter}
            onChange={(e) => choose(e.target.value)}
          >
            {['Todas', 'Hitos', 'Sin asignar', 'Con predecesoras'].map((option) => (
              <option key={option}>{option}</option>
            ))}
          </select>
        </div>
        <input
          type="search"
          aria-label="Actividad o responsable"
          placeholder="Filtrar por actividad o responsable"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="plan-meta">
        <MobileCsv rows={rows} start={plan.start} />
        <span role="status">
          Resultados · {rows.length} / {plan.tasks.length}
        </span>
        <button disabled={!rows.length} onClick={() => exportView(plan.start, rows)}>
          Descargar vista
        </button>
      </div>
      {!rows.length && <p>Sin coincidencias. Revisa los filtros de actividad.</p>}
      {mode === 'Gantt' && rows.length ? (
        <LocalGantt plan={plan} rows={rows.slice(0, limit)} edit={edit} />
      ) : mode === 'Lista' ? (
        <TaskTable plan={plan} rows={rows.slice(0, limit)} edit={edit} />
      ) : (
        <ul className="plan-rows" key={mode}>
          {rows.slice(0, limit).map((t, i) => (
            <li key={t.id}>
              {mode === 'Calendario' && rows[i - 1]?.startDay !== t.startDay && (
                <div className="bg-context p-2 mb-2 text-on-context font-semibold">
                  {calendar(plan.start, t.startDay)}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong>{t.name}</strong>
                  <p>
                    {calendar(plan.start, t.startDay)} → {calendar(plan.start, end(t))} ·{' '}
                    {t.milestone ? 'Hito' : t.durationDays + ' d'} · {t.owner || 'Sin asignar'}
                  </p>
                </div>
                {edit ? (
                  <button onClick={() => edit(t)} aria-label={'Editar ' + t.name}>
                    Editar
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
      {rows.length > limit ? (
        <button onClick={() => show(limit + 8)}>
          Mostrar más · {rows.length - limit} restantes
        </button>
      ) : null}
    </>
  );
}
function sourceName(work: Workspace) {
  return work.plan?.title ?? 'Programa local';
}
export function Planner({ work, prompt = '' }: { work: Workspace; prompt?: string }) {
  const { canEdit, data: group } = useTeam(work.id);
  const initial = baseline(work);
  const { data, write, feedback } = useEditions(work);
  const plan = data[0]?.plan ?? initial;
  const [editing, edit] = useState<Task | undefined>(() => changeRequest(prompt, plan.tasks));
  function publish(next: Plan, label: string) {
    if (write([{ at: stamp(), plan: next, label }, ...data])) edit(undefined);
  }
  return (
    <div className="operations">
      <article className="work-plan">
        <div className="plan-initial">
          <h2>
            {sourceName(work)} <span className="plan-version">V{data.length}</span>
          </h2>
          <span className="text-xs text-muted">
            {canEdit
              ? 'Cada versión conserva el original.'
              : 'Solo lectura · Puedes consultar fechas y buscar actividades.'}
          </span>
          {canEdit ? (
            <button
              data-primary=""
              onClick={() =>
                edit({ name: '', id: uuid(), owner: '', startDay: 1, durationDays: 1, after: [] })
              }
            >
              Nueva actividad
            </button>
          ) : null}
        </div>
        {editing && canEdit && (
          <Inspector title={editing.name} close={() => edit(undefined)}>
            <Crew.Provider value={crew(group)}>
              <Draft plan={plan} task={editing} publish={publish} close={() => edit(undefined)} />
            </Crew.Provider>
          </Inspector>
        )}
        <Board plan={plan} edit={canEdit ? edit : undefined} />
        <Versions data={data} initial={initial} canEdit={canEdit} publish={publish} />
        <p role="status">{feedback}</p>
      </article>
    </div>
  );
}

function Versions({
  data,
  initial,
  canEdit,
  publish,
}: {
  data: ReturnType<typeof useEditions>['data'];
  initial: Plan;
  canEdit: boolean;
  publish: Publish;
}) {
  return (
    <>
      {' '}
      {!!data.length && (
        <details>
          <summary>Versiones y línea base</summary>
          {canEdit ? (
            <button onClick={() => publish(initial, 'Línea base')}>Restaurar línea base</button>
          ) : null}
          <ol className="studio-list">
            {data.map((version, i) => (
              <li key={version.at}>
                V{data.length - i} · {version.label} · {date(version.at)}{' '}
                {canEdit && i > 0 && (
                  <button
                    onClick={() => publish(version.plan, 'Restauración V' + (data.length - i))}
                  >
                    Restaurar
                  </button>
                )}
              </li>
            ))}
          </ol>
        </details>
      )}
    </>
  );
}
