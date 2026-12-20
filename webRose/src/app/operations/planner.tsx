'use client';
import { useTeam } from './team';
import { useState } from 'react';
import type { Workspace } from '../journal';
import { calendar, end, revise, changeRequest, type Plan, type Task } from './planning';
import { baseline, useEditions } from './local-plan';
import { date, stamp, text, uuid } from './shelf';
type Publish = (plan: Plan, label: string) => void;
type EditorProps = { plan: Plan; task: Task; publish: Publish; close: () => void };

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
      <label>
        Inicio del programa
        <input type="date" name="start" defaultValue={plan.start} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label>
          Día inicial
          <input
            type="number"
            name="day"
            min={1}
            max={36500}
            required
            defaultValue={task.startDay}
          />
        </label>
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
      <label>
        Responsable
        <input name="owner" defaultValue={task.owner} />
      </label>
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
                  {t.name} · {previous ? 'Día ' + previous.startDay : 'Nueva'} → día {t.startDay} ·{' '}
                  {t.durationDays} d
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
function Board({ plan, edit }: { plan: Plan; edit?: (t: Task) => void }) {
  const [query, search] = useState('');
  const [mode, view] = useState('Gantt');
  const rows = plan.tasks.filter((t) =>
    (t.name + ' ' + t.owner).toLowerCase().includes(query.toLowerCase()),
  );
  const length = plan.tasks.reduce((n, t) => Math.max(n, end(t)), 1);
  if (!plan.tasks.length)
    return <p>Agrega la primera actividad o importa una línea base en Programa.</p>;
  if (mode === 'Calendario') rows.sort((a, b) => a.startDay - b.startDay);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Vista
          <select value={mode} onChange={(e) => view(e.target.value)}>
            <option>Gantt</option>
            <option>Calendario</option>
            <option>Lista</option>
          </select>
        </label>
        <label>
          Actividad o responsable
          <input type="search" value={query} onChange={(e) => search(e.target.value)} />
        </label>
      </div>
      <ul className="studio-list">
        {rows.map((t) => (
          <li key={t.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong>{t.name}</strong>
                <p>
                  {calendar(plan.start, t.startDay)} → {calendar(plan.start, end(t))} ·{' '}
                  {t.milestone ? 'Hito' : t.durationDays + ' d'} · {t.owner || 'Sin asignar'}
                </p>
                {mode === 'Lista' && <p>Predecesoras: {t.after.length}</p>}
              </div>
              {edit ? (
                <button onClick={() => edit(t)} aria-label={'Editar ' + t.name}>
                  Editar
                </button>
              ) : null}
            </div>
            {mode === 'Gantt' && (
              <div className="my-2 h-2 overflow-hidden rounded-full bg-inset">
                <div
                  className="h-full min-w-1 rounded-full bg-primary"
                  style={{
                    marginLeft: (100 * (t.startDay - 1)) / length + '%',
                    width: (100 * t.durationDays) / length + '%',
                  }}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
function sourceName(work: Workspace) {
  return work.plan?.title ?? 'Programa local';
}
export function Planner({ work, prompt = '' }: { work: Workspace; prompt?: string }) {
  const { canEdit } = useTeam(work.id);
  const initial = baseline(work);
  const { data, write, feedback } = useEditions(work);
  const plan = data[0]?.plan ?? initial;
  const [editing, edit] = useState<Task | undefined>(() => changeRequest(prompt, plan.tasks));
  function publish(next: Plan, label: string) {
    if (write([{ at: stamp(), plan: next, label }, ...data])) edit(undefined);
  }
  return (
    <div className="operations">
      <article>
        <h2>Plan de trabajo · V{data.length}</h2>
        <p>
          {sourceName(work)} · Edición local con dependencias fin a inicio sin desfase. No se
          modifica el archivo original.
        </p>
        {!canEdit ? <p>Solo lectura · Puedes consultar fechas y buscar actividades.</p> : null}
        {editing && canEdit ? (
          <Draft plan={plan} task={editing} publish={publish} close={() => edit(undefined)} />
        ) : (
          <>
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
            <Board plan={plan} edit={canEdit ? edit : undefined} />
            <Versions data={data} initial={initial} canEdit={canEdit} publish={publish} />{' '}
          </>
        )}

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
