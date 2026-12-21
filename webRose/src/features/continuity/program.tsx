'use client';
import { outline, togglePhase, type Phase, type Outline } from '@rose/plan-review';
import { Duration, DurationReview, useDuration } from './duration';
import { Resources } from './resources';
import { PlanBrief, localDay, attention } from './plan-brief';
import { Modes, PlanningView, type Mode } from './planning-views';
import { TimelineBar, Ruler, scaleStyle } from './timeline';
import { Connectors, LinkTools, useLinks } from './links';
import { exchange } from './exchange';
import { ImportReview } from './import-review';
import { usePage, useViewValue } from './window';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { mobileCsv } from '@/shared/continuity/mobile-csv';
import { impact } from '@/shared/continuity/workday';
import { displayDate } from '@/shared/continuity/display';
import { start } from '@/shared/continuity/calendar';
import { Settings, Predecessors, Progress, Views, useHistory } from './planning';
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
async function readSource(
  file: File,
  start: string,
  readPlan: ProgramProps['readPlan'],
): Promise<{
  message: string;
  rows: Activity[];
  issues?: string[];
  codesById?: Map<string, string>;
}> {
  if (file.size > 8 * 1024 * 1024) throw Error('Elige un archivo de hasta 8 MB.');
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'xlsx' && readPlan) return readPlan(file, start);
  if (ext === 'xml' || ext === 'xer')
    return exchange(new Uint8Array(await file.arrayBuffer()), ext);
  if (ext !== 'csv')
    throw Error('Para MPP exporta XML desde Microsoft Project. Para XLS guarda una copia XLSX.');
  const data = (await file.text())
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(/[,;]/));
  return { rows: importRows(data, []), message: 'CSV · Tarea y fecha' };
}
function Import({ project, update, readPlan }: ProgramProps) {
  const [open, show] = useState(false);
  const [receipt, record] = useState<{
    before: SharedProject;
    after: SharedProject;
    name: string;
  }>();
  const [codes, sourceCodes] = useState<Map<string, string>>();
  const [issues, warn] = useState<string[]>([]);
  const [name, identify] = useState('');
  function close() {
    request.current++;
    show(false);
    set([]);
    tell('');
    identify('');
    warn([]);
  }
  const [rows, set] = useState<Activity[]>([]);
  const [message, tell] = useState('');
  const [start, pick] = useState('');
  const request = useRef(0);
  async function select(file?: File) {
    if (!file) return;
    const id = ++request.current;
    set([]);
    identify(file.name);
    warn([]);
    tell('Leyendo archivo…');
    try {
      const result = await readSource(file, start, readPlan);
      if (id !== request.current) return;
      sourceCodes(result.codesById);
      set(result.rows);
      tell(result.message);
      warn(result.issues ?? []);
    } catch (error) {
      if (id !== request.current) return;
      tell(error instanceof Error ? error.message : 'No se pudo leer el archivo.');
    }
  }
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => show(true)}>
        Importar
      </Button>
      {open && (
        <Inspector title="Importar programa" close={close}>
          <div className="grid gap-4 whitespace-normal text-left">
            <p className="text-sm">
              Excel con barras, CSV con Tarea,Fecha, Project XML o Primavera P6 (XML y XER).
            </p>
            <details>
              <summary className="text-sm cursor-pointer">Opciones de Excel</summary>
              <label className={label}>
                Inicio si falta en Excel
                <input
                  type="date"
                  className={control}
                  value={start}
                  onChange={(e) => pick(e.target.value)}
                />
              </label>
            </details>
            <label className={control + ' cursor-pointer'}>
              Seleccionar archivo
              <input
                type="file"
                className="sr-only"
                accept=".xlsx,.csv,.xml,.xer"
                onChange={(e) => {
                  void select(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            {name && <strong className="text-sm wrap-anywhere">{name}</strong>}
            <p role="status" className="text-xs text-muted">
              {message}
            </p>
            {receipt && (
              <UndoImport
                receipt={receipt}
                project={project}
                undo={() => {
                  update(receipt.before);
                  record(undefined);
                  tell('Importación deshecha.');
                }}
              />
            )}
            {!!issues.length && (
              <details className="text-sm">
                <summary className="cursor-pointer">Omisiones · {issues.length}</summary>
                <div className="max-h-32 overflow-auto">
                  {issues.map((note, i) => (
                    <p key={i}>{note}</p>
                  ))}
                </div>
              </details>
            )}
            {rows.length > 0 && (
              <ImportReview
                codes={codes}
                acknowledge={!!issues.length}
                rows={rows}
                tasks={project.tasks}
                cancel={() => {
                  close();
                }}
                apply={(chosen) => {
                  const after = { ...project, tasks: [...project.tasks, ...chosen] };
                  record({ before: project, after, name });
                  update(after);
                  set([]);
                  warn([]);
                  tell(chosen.length + ' actividades incorporadas.');
                }}
              />
            )}
          </div>
        </Inspector>
      )}
    </>
  );
}
function UndoImport({
  receipt,
  project,
  undo,
}: {
  receipt: { before: SharedProject; after: SharedProject; name: string };
  project: SharedProject;
  undo: () => void;
}) {
  if (receipt.after.id !== project.id) return null;
  if (receipt.after !== project && JSON.stringify(receipt.after) !== JSON.stringify(project))
    return (
      <p className="text-xs text-muted">
        El programa cambió. Se conserva la importación de {receipt.name}.
      </p>
    );
  return (
    <Button variant="secondary" onClick={undo}>
      Deshacer importación de {receipt.name}
    </Button>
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
function completion(axis: ReturnType<typeof calculate>) {
  return axis.critical.size ? displayDate(iso(axis.end)) : 'Sin fecha';
}
function difference(days: number) {
  if (!Number.isFinite(days)) return 'Cambio de calendario';
  if (!days) return 'Sin cambio de plazo';
  const count = Math.abs(days);
  return (days > 0 ? 'Se retrasa ' : 'Se adelanta ') + count + (count === 1 ? ' día' : ' días');
}
function Impact({ tasks, next, task }: { tasks: Activity[]; next: Activity[]; task: Activity }) {
  const result = next.find((t) => t.id === task.id)!;
  const original = new Map(tasks.map((t) => [t.id, t]));
  const affected = next.filter((t) => t.id !== task.id && original.get(t.id)?.due !== t.due);
  const before = calculate(tasks);
  const after = calculate(next);
  return (
    <section
      className="col-span-full grid gap-3 rounded-control border border-line bg-raised p-3 text-sm"
      aria-label="Impacto en el programa"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-1">
        <strong>Fin de obra</strong>
        <span className="font-medium text-primary" role="status">
          {difference(after.end - before.end)}
        </span>
      </div>
      <p>
        {completion(before)} → {completion(after)}
      </p>
      <div className="max-h-52 overflow-auto">
        <table className="w-full text-left text-xs tabular-nums">
          <thead className="sticky top-0 bg-raised text-muted">
            <tr>
              <th className="py-2">Actividad</th>
              <th>Fin actual</th>
              <th>Propuesta</th>
            </tr>
          </thead>
          <tbody>
            {[result, ...affected].map((t) => (
              <tr key={t.id} className="border-t border-line">
                <th className="max-w-32 break-words py-2 pr-2 font-medium">{t.title}</th>
                <td className="pr-2">{displayDate(original.get(t.id)?.due)}</td>
                <td className="font-semibold">{displayDate(t.due)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">
        {affected.length === 1 ? '1 sucesora afectada' : affected.length + ' sucesoras afectadas'}
        {result.due && ' · Inicio ' + displayDate(start(result)) + ' · ' + lengthOf(result) + ' d'}
      </p>
    </section>
  );
}
function changedDates(tasks: Activity[], next: Activity[], task: Activity) {
  if (!task.title) return false;
  return next.some((t, i) => tasks[i]?.due !== t.due || tasks[i]?.duration !== t.duration);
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
      <details
        className="col-span-full rounded-control border border-line p-3 text-sm"
        open={Boolean(draft.plan?.notBefore || draft.plan?.deadline) || undefined}
      >
        <summary className="cursor-pointer font-medium">Restricciones de fecha</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {(['notBefore', 'deadline'] as const).map((key) => (
            <label key={key} className={label}>
              {key === 'notBefore' ? 'Inicio más temprano' : 'Fin máximo'}
              <input
                className={control}
                type="date"
                value={draft.plan?.[key] ?? ''}
                onChange={(e) =>
                  patch({ plan: { ...draft.plan, [key]: e.target.value || undefined } })
                }
              />
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          Se aplican al programar y al mover actividades vinculadas. Deja en blanco el límite que no
          necesites.
        </p>
      </details>
      <Settings draft={draft} patch={patch} />
      {!draft.milestone && <Resources tasks={tasks} draft={draft} patch={patch} />}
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
function adjusted(next: Activity[] | undefined, draft: Activity) {
  return next?.find((t) => t.id === draft.id)?.due !== draft.due
    ? 'Se ajustó el fin por las dependencias o el calendario.'
    : '';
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
  const preview = next && (proposal || changedDates(tasks, next, task)) ? next : undefined;
  const notice = adjusted(next, draft);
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
      {expanded && <Fields tasks={tasks} draft={draft} patch={patch} />}
      {preview && <Impact tasks={tasks} next={preview} task={task} />}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        {!expanded && (
          <Button type="button" variant="secondary" onClick={() => expand(true)}>
            Ajustar detalles
          </Button>
        )}
        <span
          className={
            error ? 'basis-full text-sm font-medium text-danger' : 'grow text-sm text-muted'
          }
          role="status"
        >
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
function matches(t: Activity, filter: string, critical: Set<string>, today: string) {
  switch (filter) {
    case 'Por revisar':
      return !!attention(t, today);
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
  if (!task.due) return 'Sin programar';
  if (task.due < localDay()) return 'Vencida';
  return task.milestone ? 'Hito' : 'Programada';
}

function phaseAlert(p: Phase, gantt: boolean) {
  if (p.blocked) return p.blocked === 1 ? '1 bloqueada' : p.blocked + ' bloqueadas';
  if (!p.first || !gantt || !p.undated) return '';
  return p.undated + ' sin fecha';
}
function Front({
  phase: p,
  axis,
  closed,
  toggle,
  gantt,
}: {
  phase: Phase;
  axis: Axis;
  closed: boolean;
  toggle: () => void;
  gantt: boolean;
}) {
  const left = ((Date.parse(p.first) / 86400000 - axis.start) * 100) / axis.span;
  const width = (((Date.parse(p.last) - Date.parse(p.first)) / 86400000 + 1) * 100) / axis.span;
  return (
    <tr className="phase-row" data-root={!p.depth}>
      <th colSpan={2} scope="row">
        <button
          style={{ paddingInlineStart: Math.min(p.depth, 6) * 14 + 6 }}
          aria-expanded={!closed}
          onClick={toggle}
        >
          <span aria-hidden className="phase-caret" />
          {p.depth > 0 && <span className="sr-only">{p.path.slice(0, -p.name.length)}</span>}{' '}
          <strong>{p.name}</strong>{' '}
          <span className="text-xs text-muted">
            Cerradas {p.finished}/{p.total}
          </span>
        </button>
      </th>
      <td className="tabular-nums">
        {p.first ? date(p.first) + ' – ' + date(p.last) : 'Sin fecha'}
      </td>
      {gantt ? (
        <td className="phase-duration">
          {!!p.first && (
            <div>
              <span style={{ marginLeft: left + '%', width: width + '%' }} />
            </div>
          )}
        </td>
      ) : (
        <td colSpan={3}>{p.undated && p.first ? p.undated + ' sin fecha' : ''}</td>
      )}
      <td>{phaseAlert(p, gantt)}</td>
    </tr>
  );
}
function QuickAdd({
  tasks,
  save,
  readOnly,
}: {
  tasks: Activity[];
  save: (rows: Activity[]) => void;
  readOnly?: boolean;
}) {
  const [title, name] = useState('');
  const [due, dateTo] = useState('');
  const [owner, assign] = useState('');
  const [message, report] = useState('');
  const input = useRef<HTMLInputElement>(null);
  if (readOnly) return null;
  function submit(event: FormEvent) {
    event.preventDefault();
    const row = {
      id: crypto.randomUUID(),
      title: title.trim(),
      due,
      owner: owner.trim(),
      blocked: false,
    };
    const result = draftRows(tasks, row, row);
    if (!result.next) {
      report(result.error);
      return;
    }
    save(result.next);
    report('Añadida · ' + row.title);
    name('');
    input.current?.focus();
  }
  return (
    <form className="quick-row" onSubmit={submit}>
      <input
        ref={input}
        required
        aria-label="Añadir actividad en línea"
        placeholder="+ Añadir actividad"
        value={title}
        onChange={(e) => name(e.target.value)}
      />
      <input
        aria-label="Asignar a"
        placeholder="Responsable"
        value={owner}
        onChange={(e) => assign(e.target.value)}
      />
      <input
        aria-label="Fin de nueva actividad"
        type="date"
        value={due}
        onChange={(e) => dateTo(e.target.value)}
      />
      <Button type="submit" size="sm" variant="secondary">
        Añadir ↵
      </Button>
      <span role="status" className="text-xs text-muted">
        {message}
      </span>
    </form>
  );
}

function Forecast({ task, tasks }: { task: Activity; tasks: Activity[] }) {
  const [days, set] = useState('1');
  if (!task.due) return null;
  return (
    <details className="border-y border-line bg-raised text-sm">
      <summary className="cursor-pointer font-medium">Dosp · Simular retraso</summary>
      <label className="my-3 flex items-center gap-3">
        Días naturales
        <input
          className={control + ' w-24'}
          type="number"
          min={0}
          max={999}
          value={days}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <p role="status">
        {/^\d{1,3}$/.test(days) ? impact(tasks, task, days + ' días') : 'Indica de 0 a 999 días.'}
      </p>
    </details>
  );
}

export function Inspector({
  close,
  children,
  title,
}: {
  close: () => void;
  children: React.ReactNode;
  title: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = ref.current!;
    const previous = document.activeElement;
    if (panel.showModal) panel.showModal();
    else panel.open = true;
    panel.querySelector<HTMLElement>('form input:not([readonly]),form summary')?.focus();
    return () => {
      panel.close?.();
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="task-inspector"
      aria-label={title || 'Nueva actividad'}
      onCancel={close}
    >
      <header className="flex items-center justify-between gap-3 border-b border-line p-4">
        <strong>{title || 'Nueva actividad'}</strong>
        <button aria-label="Cerrar detalles" className="size-9" onClick={close}>
          ✕
        </button>
      </header>
      {children}
    </dialog>
  );
}

function TableDates({ task, tasks }: { task: Activity; tasks: Activity[] }) {
  const delta =
    task.baseline && task.due
      ? (Date.parse(task.due) - Date.parse(task.baseline)) / 86400000
      : null;
  const parents = task.after?.map((id) => tasks.find((t) => t.id === id)?.title).join(', ');
  return (
    <>
      <td className="plan-extra" data-title="Inicio">
        {date(start(task))}
      </td>
      <td className="plan-extra" data-title="Predecesoras">
        {parents || '—'}
      </td>
      <td className="plan-extra" data-title="Desvío vs. base">
        {delta === null ? '—' : (delta > 0 ? '+' : '') + delta + ' d'}
      </td>
    </>
  );
}

function ScheduleDates({
  t,
  session,
  readOnly,
  locked,
  axis,
  edit,
  gantt,
  project,
}: {
  t: Activity;
  session: ReturnType<typeof useDuration>;
  readOnly?: boolean;
  locked: boolean;
  axis: Axis;
  edit: (t: Activity, proposal?: Activity) => void;
  gantt: boolean;
  project: SharedProject;
}) {
  const projected = session.changes.get(t.id) ?? t;
  return (
    <>
      <td>
        <div className="schedule-finish">
          <button
            disabled={!!session.draft}
            className="text-left tabular-nums"
            onClick={() => edit(t)}
          >
            {date(projected.due)}
          </button>
          <Duration task={t} session={session} locked={readOnly || locked} />
        </div>
      </td>
      {gantt && (
        <td className="plan-bar px-3">
          <TimelineBar
            task={projected}
            axis={axis}
            edit={session.draft ? () => {} : edit}
            readOnly={readOnly || !!session.draft}
          />
        </td>
      )}
      {!gantt && <TableDates task={projected} tasks={project.tasks} />}
    </>
  );
}
function projectedAxis(session: ReturnType<typeof useDuration>, axis: Axis) {
  return session.result?.axis ?? axis;
}
function indent(depth: number) {
  return Math.min(depth, 6) * 12 + 8;
}
function Grid({
  fold,
  setFold,
  session,
  locked,
  project,
  today,
  selection,
  readOnly,
  rows,
  axis: base,
  edit,
  owner,
  gantt,
  zoom,
}: {
  readOnly?: boolean;
  session: ReturnType<typeof useDuration>;
  locked: boolean;
  project: SharedProject;
  today: string;
  selection: { ids: string[]; toggle: (id: string) => void };
  rows: Outline<Activity>[];
  fold: Set<string>;
  setFold: (v: Set<string>) => void;
  axis: Axis;
  edit: (t: Activity, proposal?: Activity) => void;
  owner: (t: Activity, value: string) => void;
  gantt: boolean;
  zoom: number;
}) {
  const axis = projectedAxis(session, base);
  return (
    <>
      <div
        style={scaleStyle(axis, zoom, today)}
        data-gantt={gantt}
        className="schedule-scroll overflow-x-auto rounded-xl border border-line"
      >
        {gantt && <Connectors rows={rows.flatMap((r) => ('task' in r ? [r.task] : []))} />}
        <table className="plan-rows schedule-table w-full text-left text-sm">
          <thead className="bg-raised text-xs text-muted">
            <tr>
              <th className="p-4">Actividad</th>
              <th>Responsable</th>
              <th>Fin · Días</th>
              {gantt && (
                <th className="px-3">
                  <Ruler axis={axis} zoom={zoom} />
                </th>
              )}
              {!gantt && (
                <>
                  <th>Inicio</th>
                  <th>Predecesoras</th>
                  <th>Desvío vs. base</th>
                </>
              )}
              <th className="p-3">Campo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              if ('phase' in row)
                return (
                  <Front
                    key={'phase:' + row.phase.path}
                    phase={row.phase}
                    axis={axis}
                    closed={fold.has(row.phase.path)}
                    toggle={() => setFold(togglePhase(fold, row.phase.path))}
                    gantt={gantt}
                  />
                );
              const t = row.task;
              return (
                <tr
                  data-projected={session.changes.has(t.id)}
                  id={t.id}
                  tabIndex={-1}
                  className="border-t border-line hover:bg-raised"
                  key={'task:' + t.id}
                >
                  <td>
                    <div
                      className="flex items-center gap-1 pl-2"
                      style={{ paddingInlineStart: indent(row.depth) }}
                    >
                      {!readOnly && (
                        <label className="work-select">
                          <input
                            type="checkbox"
                            aria-label={'Seleccionar ' + t.title}
                            checked={selection.ids.includes(t.id)}
                            onChange={() => selection.toggle(t.id)}
                          />
                        </label>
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
                      readOnly={readOnly || !!session.draft}
                      key={t.owner}
                      aria-label={'Responsable de ' + t.title}
                      className="w-32 rounded bg-transparent py-2 hover:bg-canvas"
                      placeholder="Sin responsable"
                      defaultValue={t.owner}
                      onBlur={(e) => owner(t, e.target.value.trim())}
                    />
                  </td>
                  <ScheduleDates
                    {...{ t, session, readOnly, locked, axis, edit, gantt, project }}
                  />
                  <td className="plan-action px-3">
                    <Link
                      href={'/campo?tarea=' + t.id}
                      aria-label={
                        (readOnly ? 'Ver bitácora de ' : 'Registrar avance de ') + t.title
                      }
                      className="text-xs font-medium underline underline-offset-4"
                    >
                      {readOnly ? 'Ver' : 'Registrar'}
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows.length && (
          <p className="p-6 text-sm text-muted">Sin coincidencias. Prueba otro filtro.</p>
        )}
      </div>
    </>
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
function TimeNavigation({ axis }: { axis: Axis }) {
  const today = Date.parse(localDay()) / 86400000;
  function jump(button: HTMLButtonElement, direction: number) {
    const frame = button.closest('.planning-desk')?.querySelector<HTMLElement>('.schedule-scroll');
    const ruler = frame?.querySelector<HTMLElement>('.schedule-ruler');
    if (!frame || !ruler) return;
    const pinned = frame.querySelector('th')?.clientWidth ?? 0;
    const visible = frame.clientWidth - pinned;
    const x = ruler.getBoundingClientRect().left - frame.getBoundingClientRect().left;
    frame.scrollLeft += direction
      ? direction * visible * 0.8
      : x + (ruler.clientWidth * (today - axis.start + 0.5)) / axis.span - pinned - visible / 2;
  }
  return (
    <div role="group" aria-label="Desplazar calendario">
      <button aria-label="Periodo anterior" onClick={(e) => jump(e.currentTarget, -1)}>
        ←
      </button>
      {today >= axis.start && today <= axis.end && (
        <button onClick={(e) => jump(e.currentTarget, 0)}>Hoy</button>
      )}
      <button aria-label="Periodo siguiente" onClick={(e) => jump(e.currentTarget, 1)}>
        →
      </button>
    </div>
  );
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
      {zoom > 1 && <TimeNavigation axis={axis} />}
      <div role="group" aria-label="Escala temporal">
        {(axis.span > 4000 ? [1] : [1, 2, 4]).map((n) => (
          <button key={n} aria-pressed={zoom === n} onClick={() => scale(n)}>
            {n === 1 ? 'Ajustar' : n === 2 ? 'Semana' : 'Día'}
          </button>
        ))}
      </div>
    </div>
  );
}
function useInspector(links: ReturnType<typeof useLinks>, initial?: Activity) {
  const [proposal, stage] = useState<Activity>();
  const [task, edit] = useState(initial);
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
  }
  useEffect(() => {
    if (!task && opener.current) {
      opener.current.focus({ preventScroll: true });
      opener.current = null;
    }
  }, [task]);
  return { task, proposal, open, dismiss };
}
function ProgramFilter({ filter, choose }: { filter: string; choose: (v: string) => void }) {
  return (
    <select
      className={control}
      value={filter}
      aria-label="Filtrar programa"
      onChange={(e) => {
        choose(e.target.value);
      }}
    >
      {['Todas', 'Por revisar', 'Ruta crítica', 'Bloqueadas', 'Sin fecha', 'Terminadas'].map(
        (f) => (
          <option key={f}>{f}</option>
        ),
      )}
    </select>
  );
}
function ChartFocus({ wide, widen }: { wide: boolean; widen: (value: boolean) => void }) {
  return (
    <button className="focus-chart" aria-pressed={wide} onClick={() => widen(!wide)}>
      {wide ? 'Mostrar columnas' : 'Ampliar cronograma'}
    </button>
  );
}
function usePlanDisplay(project: SharedProject) {
  const [zoom, scale] = useViewValue(project.id, 'plan-zoom', 1);
  const [wide, widen] = useViewValue(project.id, 'plan-wide', false);
  const [query, search] = useViewValue(project.id, 'plan-query', '');
  const [filter, choose] = useViewValue(project.id, 'plan-filter', 'Todas');
  const [mode, toggle] = useViewValue<Mode>(project.id, 'plan-mode', 'Gantt');
  const gantt = mode === 'Gantt';
  return { zoom, scale, wide, widen, query, search, filter, choose, mode, toggle, gantt };
}
export function Program(props: Access & { initial?: Activity }) {
  const {
    project,
    project: { tasks },
  } = props;
  const display = usePlanDisplay(project);
  const { zoom, scale, wide, widen } = display;
  const { query, search, filter, choose, mode, toggle, gantt } = display;
  const { save, undo, redo } = useHistory(props);
  const links = useLinks(tasks, save);
  const session = useDuration(tasks, save);
  const [selected, select] = useState<string[]>([]);
  const [today] = useState(localDay);
  function check(id: string) {
    select((s) => (s.includes(id) ? s.filter((v) => v !== id) : [...s, id]));
  }
  const { task, proposal, open, dismiss } = useInspector(links, props.initial);
  const pick = links.active && !props.readOnly ? links.choose : open;
  const axis = useMemo(() => calculate(tasks), [tasks]);
  const page = useGridPage(tasks, display, axis, { today, session });
  const rows = page.rows;
  const owner = ownerEditor(tasks, save);
  return (
    <div
      className="planning-desk"
      data-wide={wide}
      data-mode={mode}
      onKeyDown={(e) => {
        if (e.key === 'Escape') links.close();
      }}
    >
      <PlanBrief
        tasks={tasks}
        today={today}
        critical={axis.critical}
        open={open}
        review={() => {
          links.close();
          search('');
          select([]);
          choose('Por revisar');
        }}
      />
      <div className="plan-tools relative flex flex-wrap items-center gap-2">
        <Modes
          mode={mode}
          choose={(m) => {
            links.close();
            toggle(m);
          }}
        />
        <input
          className={control + ' min-w-0 grow'}
          placeholder="Buscar actividad"
          aria-label="Buscar actividades"
          value={query}
          onChange={(e) => {
            search(e.target.value);
            select([]);
          }}
        />
        <ProgramFilter
          filter={filter}
          choose={(v) => {
            choose(v);
            select([]);
          }}
        />
        {!props.readOnly && (
          <>
            <Import key={props.project.id} {...props} />
            <Button
              size="sm"
              onClick={() => open({ id: crypto.randomUUID(), title: '', due: '', blocked: false })}
            >
              Nueva actividad
            </Button>
          </>
        )}
      </div>
      <div className="plan-options">
        <Views
          {...props}
          view={{ query, filter, gantt, mode }}
          restore={(v) => {
            search(v.query);
            choose(v.filter);
            toggle(v.mode ?? (v.gantt ? 'Gantt' : 'Tabla'));
            select([]);
          }}
        />
        {!props.readOnly && (
          <Batch {...props} save={save} selected={selected} clear={() => select([])} />
        )}
        <DependencyReview links={links} tasks={tasks} hidden={props.readOnly || !!task} />
        <ChartFocus wide={wide} widen={widen} />
        <Scale axis={projectedAxis(session, axis)} gantt={gantt} zoom={zoom} scale={scale} />
      </div>
      <DurationReview session={session} tasks={tasks} />
      {task && (
        <Inspector close={dismiss} title={task.title}>
          {!proposal && <Forecast task={task} tasks={tasks} />}
          {props.readOnly ? (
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
          )}

          {!proposal && <TaskChat task={task} {...props} />}
        </Inspector>
      )}
      <PlanningView mode={mode} rows={rows} open={pick}>
        {page.controls}
        <Grid
          session={session}
          locked={links.active}
          project={project}
          today={today}
          selection={{ ids: selected, toggle: check }}
          readOnly={props.readOnly}
          rows={page.items}
          fold={page.fold}
          setFold={page.setFold}
          axis={axis}
          edit={pick}
          owner={owner}
          zoom={zoom}
          gantt={gantt}
        />
      </PlanningView>
      <QuickAdd tasks={tasks} save={save} readOnly={props.readOnly} />
      <MobileTransfer rows={rows} selected={selected} readOnly={props.readOnly} />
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
function MobileTransfer({
  rows,
  selected,
  readOnly,
}: {
  rows: Activity[];
  selected: string[];
  readOnly?: boolean;
}) {
  const [result, tell] = useState('');
  const visible = rows.filter((t) => !selected.length || selected.includes(t.id));
  const dated = visible.filter((t) => t.due);
  if (readOnly || !dated.length) return null;
  let csv = '',
    error = '';
  try {
    csv = mobileCsv(dated);
  } catch (e) {
    error = (e as Error).message;
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(csv);
      tell('Fechas copiadas.');
    } catch {
      tell('Selecciona y copia las filas del cuadro.');
    }
  }
  return (
    <details className="text-sm" onToggle={() => tell('')}>
      <summary className="cursor-pointer py-2">Exportar fechas en CSV</summary>
      <p>
        Se incluyen {dated.length} de {visible.length} actividades{' '}
        {selected.length ? 'seleccionadas visibles' : 'visibles'}. Solo se copian nombres y fechas
        de fin. Las actividades sin fecha se omiten.
      </p>
      <p className="my-2 text-muted">
        Usa esta copia para otra obra o una hoja de cálculo. Al importar en la app, se crean tareas
        nuevas.
      </p>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <>
          <textarea
            readOnly
            rows={4}
            aria-label="Actividades y fechas en CSV"
            className={control + ' w-full'}
            value={csv}
            onFocus={(e) => e.target.select()}
          />
          <Button size="sm" variant="secondary" onClick={copy}>
            Copiar CSV
          </Button>
          <span className="ml-2" role="status">
            {result}
          </span>
        </>
      )}
    </details>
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

function useGridPage(
  tasks: Activity[],
  { filter, query }: ReturnType<typeof usePlanDisplay>,
  axis: Axis,
  { today, session }: { today: string; session: ReturnType<typeof useDuration> },
) {
  const [fold, setFold] = useState(new Set<string>());
  const rows = tasks.filter(
    (t) =>
      matches(t, filter, axis.critical, today) &&
      [t.title, t.owner, t.plan?.front].join(' ').toLowerCase().includes(query.toLowerCase()),
  );
  const items = outline(rows, start, fold, (t) => session.changes.get(t.id) ?? t);
  const page = usePage(items, 'Páginas del programa', JSON.stringify([query, filter]), (r) =>
    'task' in r ? r.task.id : '',
  );
  return { ...page, rows, fold, setFold };
}
function ownerEditor(tasks: Activity[], save: (rows: Activity[]) => void) {
  return (t: Activity, value: string) => {
    if ((t.owner ?? '') !== value) save(tasks.map((a) => (a === t ? { ...a, owner: value } : a)));
  };
}
