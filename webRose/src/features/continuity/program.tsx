'use client';
import { TimelineBar, Ruler } from './timeline';
import { Connectors, LinkTools, useLinks } from './links';
import { usePage } from './window';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { start } from '@/shared/continuity/calendar';
import { Settings, Predecessors, Progress, groups, Views, useHistory } from './planning';
import { ContextThreads, type Access } from './coordination';
import { Batch, Comparison, ScenarioImpact } from './batch';
import { Button } from '@/shared/ui/button';
import type { Activity, SharedProject } from '@/shared/continuity/project';
import { calculate, iso, lengthOf, reviseDates, importRows } from './plan';

export type ProgramProps = {
  readOnly?: boolean;
  project: SharedProject;
  update: (p: SharedProject) => void;
  readPlan?: (file: File, start: string) => Promise<{ rows: Activity[]; message: string }>;
};
const control = 'rounded-control bg-canvas border border-line px-3 py-2 text-sm';
const label = 'grid gap-1.5 text-xs font-medium text-muted';
const date = (s: string) =>
  s
    ? new Date(s + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })
    : 'Sin fecha';
function Import({ project, update, readPlan }: ProgramProps) {
  const [rows, set] = useState<Activity[]>([]);
  const [message, tell] = useState('');
  const [start, pick] = useState('');
  async function select(file?: File) {
    if (!file) return;
    set([]);
    tell('Leyendo archivo…');
    try {
      if (file.name.toLowerCase().endsWith('.xlsx') && readPlan) {
        const result = await readPlan(file, start);
        const used = new Set(project.tasks.map((t) => t.title.toLowerCase()));
        if (result.rows.some((t) => used.has(t.title.toLowerCase())))
          throw Error(
            'El libro incluye actividades existentes. Revisa los nombres antes de agregarlo.',
          );
        set(result.rows);
        tell(result.message);
        return;
      }
      const data = (await file.text())
        .trim()
        .split(/\r?\n/)
        .map((line) => line.split(/[,;]/));
      set(importRows(data, project.tasks));
      tell(file.name);
    } catch (error) {
      tell(error instanceof Error ? error.message : 'No se pudo leer el archivo.');
    }
  }
  return (
    <details className="group">
      <summary className="cursor-pointer rounded-control border border-line px-3 py-2 text-sm">
        Importar
      </summary>
      <div className="absolute right-0 z-10 mt-2 grid w-80 max-w-full gap-4 rounded-xl border border-line bg-canvas p-5 shadow-lg">
        <p className="text-sm">Excel con barras de programa o CSV con columnas Tarea,Fecha.</p>
        <label className={label}>
          Inicio si falta en Excel
          <input
            type="date"
            className={control}
            value={start}
            onChange={(e) => pick(e.target.value)}
          />
        </label>
        <label className={control + ' cursor-pointer'}>
          Seleccionar archivo
          <input
            type="file"
            className="sr-only"
            accept=".xlsx,.csv"
            onChange={(e) => {
              void select(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        <p role="status" className="text-xs text-muted">
          {message}
        </p>
        {rows.length > 0 && (
          <>
            <ul className="max-h-48 overflow-auto text-sm">
              {rows.map((t) => (
                <li key={t.id}>
                  {t.title} · {date(t.due)}
                  {t.due && (
                    <span className="block text-xs text-muted">
                      {t.milestone ? 'Hito' : lengthOf(t) + ' d'}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <Button
              onClick={() => {
                update({ ...project, tasks: [...project.tasks, ...rows] });
                set([]);
                tell('Actividades incorporadas.');
              }}
            >
              Agregar {rows.length} actividades
            </Button>
          </>
        )}
      </div>
    </details>
  );
}
function draftRows(tasks: Activity[], draft: Activity, original: Activity) {
  try {
    const current = tasks.find((t) => t.id === original.id);
    if (current && JSON.stringify(current) !== JSON.stringify(original))
      return { error: 'La actividad cambió. Vuelve a abrirla antes de guardar.' };
    if (!draft.title.trim()) return { error: 'Escribe un nombre.' };
    if (tasks.some((t) => t.id !== draft.id && t.title.toLowerCase() === draft.title.toLowerCase()))
      return { error: 'Ya existe una actividad con ese nombre.' };
    const all = tasks.some((t) => t.id === draft.id) ? tasks : [...tasks, draft];
    return { next: reviseDates(all, draft) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
function Impact({ tasks, next, task }: { tasks: Activity[]; next: Activity[]; task: Activity }) {
  const result = next.find((t) => t.id === task.id)!;
  const count = next.filter((t, i) => t.id !== task.id && tasks[i]?.due !== t.due).length;
  const before = calculate(tasks),
    after = calculate(next);
  return (
    <div className="sm:col-span-3">
      <strong>Revisar cambio · {task.title}</strong>
      <p>
        Fin previsto: {date(task.due)} → {date(result.due)} ·{' '}
        {count === 1 ? '1 sucesora afectada' : count + ' sucesoras afectadas'}
      </p>
      {after.critical.size > 0 && (
        <p>
          Fin de obra: {date(iso(before.end))} → {date(iso(after.end))}
        </p>
      )}
      <details className="mt-2">
        <summary className="cursor-pointer text-sm font-medium">
          Comparar fechas por actividad
        </summary>
        <Comparison tasks={tasks} next={next} />
      </details>
    </div>
  );
}
function Fields({
  draft,
  patch,
  tasks,
}: {
  tasks: Activity[];
  draft: Activity;
  patch: (change: Partial<Activity>) => void;
}) {
  return (
    <>
      <label className={label}>
        Actividad
        <input
          required
          value={draft.title}
          className={control}
          onChange={(e) => patch({ title: e.target.value })}
        />
      </label>
      <label className={label}>
        Fin previsto
        <input
          className={control}
          value={draft.due}
          type="date"
          onChange={(e) => patch({ due: e.target.value })}
        />
      </label>
      <label className={label}>
        Duración en días
        <input
          className={control}
          disabled={draft.milestone}
          type="number"
          min={1}
          max={3650}
          value={lengthOf(draft)}
          onChange={(e) => patch({ duration: Number(e.target.value) })}
        />
      </label>
      <label className={label}>
        Responsable
        <input
          className={control}
          value={draft.owner ?? ''}
          onChange={(e) => patch({ owner: e.target.value })}
        />
      </label>
      <Settings draft={draft} patch={patch} />
      <Predecessors tasks={tasks} draft={draft} patch={patch} />
      <div className="space-y-2 text-sm">
        <label className="flex gap-2">
          <input
            type="checkbox"
            checked={!!draft.milestone}
            onChange={(e) => patch({ milestone: e.target.checked })}
          />
          Hito
        </label>
        <label className="flex gap-2">
          <input
            type="checkbox"
            disabled={draft.blocked}
            checked={!!draft.done}
            onChange={(e) => patch({ done: e.target.checked })}
          />
          Terminada
        </label>
      </div>
    </>
  );
}
function Editor({
  proposal,
  task,
  tasks,
  save,
  close,
}: {
  proposal?: Activity;
  task: Activity;
  tasks: Activity[];
  save: (rows: Activity[]) => void;
  close: () => void;
}) {
  const [draft, set] = useState(proposal ?? task);
  const [expanded, expand] = useState(!proposal);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const target = form.current?.querySelector<HTMLElement>(
      expanded ? 'input:not([readonly])' : 'summary',
    );
    target?.focus({ preventScroll: true });
    form.current?.scrollIntoView?.({ block: 'nearest' });
  }, [expanded]);
  const patch = (change: Partial<Activity>) => set({ ...draft, ...change });
  const { error, next } = draftRows(tasks, draft, task);
  const notice = proposal
    ? null
    : next
        ?.filter((t, i) => t.due !== (t.id === draft.id ? draft.due : tasks[i]?.due))
        .map((t) => t.title + ' → ' + date(t.due))
        .join(' · ');

  function submit(e: FormEvent) {
    e.preventDefault();
    if (next) {
      save(next);
      close();
    }
  }
  return (
    <form
      ref={form}
      aria-label="Detalles de la actividad"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
      onSubmit={submit}
      className="grid gap-4 rounded-xl border border-line bg-raised p-5 sm:grid-cols-3"
    >
      {proposal && next && <Impact tasks={tasks} next={next} task={task} />}
      {expanded && <Fields tasks={tasks} draft={draft} patch={patch} />}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        {!expanded && (
          <Button type="button" variant="secondary" onClick={() => expand(true)}>
            Ajustar detalles
          </Button>
        )}
        <span className="grow text-sm text-muted" role="status">
          {error || notice}
        </span>
        <Button variant="ghost" onClick={close}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!next}>
          Guardar actividad
        </Button>
      </div>
    </form>
  );
}
type Axis = ReturnType<typeof calculate>;
function matches(t: Activity, filter: string, critical: Set<string>) {
  switch (filter) {
    case 'Ruta crítica':
      return critical.has(t.id);
    case 'Bloqueadas':
      return t.blocked;
    case 'Sin fecha':
      return !t.due;
    case 'Terminadas':
      return t.done;
    default:
      return true;
  }
}
function status(task: Activity) {
  if (task.done) return 'Terminada';
  if (task.blocked) return 'Bloqueada';
  return task.milestone ? 'Hito' : 'En curso';
}
function Grid({
  project,
  today,
  selection,
  readOnly,
  rows,
  axis,
  edit,
  owner,
  gantt,
  zoom,
}: {
  readOnly?: boolean;
  project: SharedProject;
  today: string;
  selection: { ids: string[]; toggle: (id: string) => void };
  rows: Activity[];
  axis: Axis;
  edit: (t: Activity, proposal?: Activity) => void;
  owner: (t: Activity, value: string) => void;
  gantt: boolean;
  zoom: number;
}) {
  return (
    <div className="schedule-scroll overflow-x-auto rounded-xl border border-line">
      {gantt && <Connectors rows={rows} />}
      <table className="plan-rows schedule-table w-full text-left text-sm">
        <thead className="bg-raised text-xs text-muted">
          <tr>
            <th className="p-4">Actividad</th>
            <th>Responsable</th>
            <th>Fin</th>
            {gantt && (
              <th className="px-3">
                <Ruler axis={axis} zoom={zoom} />
              </th>
            )}
            <th className="p-3">Campo</th>
          </tr>
        </thead>
        {groups(rows).map(([front, items]) => (
          <tbody key={front}>
            {front && (
              <tr className="border-t border-line bg-raised">
                <th className="px-4 py-2 text-left" scope="rowgroup" colSpan={gantt ? 5 : 4}>
                  {front} · {items.length}
                </th>
              </tr>
            )}
            {items.map((t) => (
              <tr
                id={t.id}
                tabIndex={-1}
                className="border-t border-line hover:bg-raised"
                key={t.id}
              >
                <td>
                  <div className="flex items-center gap-1 pl-2">
                    {!readOnly && (
                      <input
                        type="checkbox"
                        aria-label={'Seleccionar ' + t.title}
                        checked={selection.ids.includes(t.id)}
                        onChange={() => selection.toggle(t.id)}
                      />
                    )}
                    <button
                      className="schedule-name grid min-w-40 gap-1 p-4 text-left"
                      onClick={() => edit(t)}
                    >
                      <strong>{t.title}</strong>
                      <span className="text-xs text-muted">
                        {status(t)}
                        {axis.critical.has(t.id) ? ' · Crítica' : ''}
                      </span>
                      <Progress task={t} project={project} today={today} />
                    </button>
                  </div>
                </td>
                <td>
                  <input
                    readOnly={readOnly}
                    key={t.owner}
                    aria-label={'Responsable de ' + t.title}
                    className="w-32 rounded bg-transparent py-2 hover:bg-canvas"
                    placeholder="Sin responsable"
                    defaultValue={t.owner}
                    onBlur={(e) => owner(t, e.target.value.trim())}
                  />
                </td>
                <td>
                  <button className="min-w-20 text-left tabular-nums" onClick={() => edit(t)}>
                    {date(t.due)}
                    {t.due && (
                      <span className="block text-xs text-muted">
                        {t.milestone ? 'Hito' : lengthOf(t) + ' d'}
                      </span>
                    )}
                  </button>
                </td>
                {gantt && (
                  <td
                    className="plan-bar px-3"
                    style={
                      {
                        '--step':
                          (100 * Math.max(1, Math.ceil(axis.span / (6 * zoom)))) / axis.span + '%',
                      } as React.CSSProperties
                    }
                  >
                    <TimelineBar task={t} axis={axis} edit={edit} readOnly={readOnly} />
                  </td>
                )}
                <td className="plan-action px-3">
                  <Link
                    href={'/campo?tarea=' + t.id}
                    aria-label={(readOnly ? 'Ver bitácora de ' : 'Registrar avance de ') + t.title}
                    className="text-xs font-medium underline underline-offset-4"
                  >
                    {readOnly ? 'Ver' : 'Registrar'}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
      {!rows.length && (
        <p className="p-6 text-sm text-muted">Sin coincidencias. Prueba otro filtro.</p>
      )}
    </div>
  );
}
function detail(task: Activity) {
  return (
    <p>
      {task.title} · {task.owner || 'Sin responsable'} · {date(task.due)} · {task.duration ?? 1}{' '}
      días · {status(task)}
    </p>
  );
}

function TaskChat({ task, ...props }: Access & { task?: Activity }) {
  if (!task || !props.project.tasks.some((t) => t.id === task.id)) return null;
  return <ContextThreads key={'chat' + task.id} {...props} taskId={task.id} />;
}
function Scale({
  axis,
  gantt,
  zoom,
  scale,
}: {
  axis: Axis;
  gantt: boolean;
  zoom: number;
  scale: (value: number) => void;
}) {
  if (!gantt || !axis.critical.size) return null;
  return (
    <div className="schedule-heading">
      <strong>
        {date(iso(axis.start))} — {date(iso(axis.end))} {iso(axis.end).slice(0, 4)}
      </strong>
      <span>
        {axis.span} días · {axis.critical.size} en ruta crítica
      </span>
      <span className="schedule-key">Crítica</span>
      <span className="schedule-key ordinary">Actividad</span>
      <div role="group" aria-label="Escala temporal">
        {[1, 2, 4].map((n) => (
          <button key={n} aria-pressed={zoom === n} onClick={() => scale(n)}>
            {n === 1 ? 'Ajustar' : n + '×'}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Program(props: Access) {
  const { project } = props;
  const { tasks } = project;
  const [zoom, scale] = useState(1);
  const [proposal, stage] = useState<Activity>();
  const [query, search] = useState('');
  const [filter, choose] = useState('Todas');
  const [gantt, toggle] = useState(true);
  const [task, edit] = useState<Activity>();
  const { save, undo, redo } = useHistory(props);
  const links = useLinks(tasks, save);
  const [selected, select] = useState<string[]>([]);
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  function check(id: string) {
    select((s) => (s.includes(id) ? s.filter((v) => v !== id) : [...s, id]));
  }
  const opener = useRef<HTMLElement | null>(null);
  function open(t: Activity, change?: Activity) {
    links.close();
    stage(change);
    opener.current = document.activeElement as HTMLElement;
    edit(t);
  }
  function dismiss() {
    stage(undefined);
    edit(undefined);
    opener.current?.focus();
  }
  const axis = calculate(tasks);
  const rows = tasks.filter(
    (t) =>
      matches(t, filter, axis.critical) &&
      [t.title, t.owner, t.plan?.front].join(' ').toLowerCase().includes(query.toLowerCase()),
  );

  const page = usePage(rows, 'Páginas del programa', JSON.stringify([query, filter]), (t) => t.id);
  function owner(t: Activity, value: string) {
    if ((t.owner ?? '') !== value) save(tasks.map((a) => (a === t ? { ...a, owner: value } : a)));
  }
  return (
    <div
      className="space-y-4"
      onKeyDown={(e) => {
        if (e.key === 'Escape') links.close();
      }}
    >
      <div className="plan-tools relative flex flex-wrap items-center gap-2">
        <input
          className={control + ' min-w-0 grow'}
          placeholder="Buscar actividad o responsable"
          aria-label="Buscar actividades"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            select([]);
          }}
        />
        <select
          className={control}
          value={filter}
          aria-label="Filtrar programa"
          onChange={(e) => {
            choose(e.target.value);
            select([]);
          }}
        >
          {['Todas', 'Ruta crítica', 'Bloqueadas', 'Sin fecha', 'Terminadas'].map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <Button variant="secondary" size="sm" onClick={() => toggle(!gantt)}>
          {gantt ? 'Ver tabla' : 'Ver Gantt'}
        </Button>
        {!props.readOnly && (
          <>
            <Import {...props} />
            <Button
              size="sm"
              onClick={() => open({ id: crypto.randomUUID(), title: '', due: '', blocked: false })}
            >
              Nueva actividad
            </Button>
          </>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-[auto_1fr] sm:gap-5">
        <Views
          {...props}
          view={{ query, filter, gantt }}
          restore={(v) => {
            search(v.query);
            choose(v.filter);
            toggle(v.gantt);
            select([]);
          }}
        />
        {!props.readOnly && (
          <Batch {...props} save={save} selected={selected} clear={() => select([])} />
        )}
      </div>
      {task &&
        (props.readOnly ? (
          detail(project.tasks.find((t) => t.id === task.id)!)
        ) : (
          <Editor
            proposal={proposal}
            key={task.id + JSON.stringify(proposal)}
            task={task}
            tasks={tasks}
            save={save}
            close={dismiss}
          />
        ))}
      {!proposal && <TaskChat task={task} {...props} />}
      <Scale axis={axis} gantt={gantt} zoom={zoom} scale={scale} />
      <DependencyReview links={links} tasks={tasks} hidden={props.readOnly || !!task} />
      {page.controls}
      <Grid
        project={project}
        today={today}
        selection={{ ids: selected, toggle: check }}
        readOnly={props.readOnly}
        rows={page.items}
        axis={axis}
        edit={links.active && !props.readOnly ? links.choose : open}
        owner={owner}
        zoom={zoom}
        gantt={gantt}
      />
      <PlanActions
        actions={{ save, undo, redo }}
        axis={axis}
        tasks={tasks}
        readOnly={props.readOnly}
      />
    </div>
  );
}

function DependencyReview({
  links,
  tasks,
  hidden,
}: {
  links: ReturnType<typeof useLinks>;
  tasks: Activity[];
  hidden: boolean;
}) {
  if (hidden) return null;
  return (
    <div className="space-y-2">
      <LinkTools links={links} />
      {links.result?.next && (
        <>
          <ScenarioImpact tasks={tasks} next={links.result.next} />
          <Comparison tasks={tasks} next={links.result.next} />
        </>
      )}
    </div>
  );
}
function PlanActions({
  actions,
  axis,
  tasks,
  readOnly,
}: {
  actions: ReturnType<typeof useHistory>;
  axis: Axis;
  tasks: Activity[];
  readOnly?: boolean;
}) {
  const { save, undo, redo } = actions;
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
      <span className="grow">
        {axis.critical.size
          ? axis.critical.size + ' en ruta crítica · ' + axis.span + ' días'
          : 'Selecciona una actividad para asignar fechas o dependencias.'}
      </span>
      {undo && (
        <Button size="sm" variant="ghost" onClick={undo}>
          Deshacer
        </Button>
      )}
      {redo && (
        <Button size="sm" variant="ghost" onClick={redo}>
          Rehacer
        </Button>
      )}
      {!readOnly && (
        <Button
          disabled={!axis.critical.size}
          variant="secondary"
          size="sm"
          onClick={() =>
            save(
              tasks.map((t) => ({
                ...t,
                baseline: t.due,
                plan: { ...t.plan, baselineStart: start(t) },
              })),
            )
          }
        >
          Fijar línea base
        </Button>
      )}
    </div>
  );
}
