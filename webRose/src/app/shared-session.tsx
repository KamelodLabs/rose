'use client';
import { asksBudget } from '@rose/plan-review/budget';
import { asksResources, auditLabels } from '@rose/plan-review';
import { usePrivateMemory, MemoryEditor } from './private-memory';
import {
  useRef,
  useEffect,
  useMemo,
  useState,
  createContext,
  useContext,
  type ReactNode,
} from 'react';
import { measure, displayDate, reviewState } from '@/shared/continuity/display';
import { ReportPhotos } from '@/shared/continuity/report-photos';
import { asksDelay, comparesPlan } from '@rose/plan-review/progress';
import Link from 'next/link';
import { Session, type ChatMessage } from '@/features/assistant';
import {
  MonitorReply,
  AuditReply,
  AuditRunner,
  Maintenance,
  BudgetResult,
  ScopePicker,
  ResourceResult,
  useViewValue,
  ReportReply,
  ReminderReply,
  FileAnswer,
  asksFiles,
  respond,
  previewDate,
  undoDate,
} from '@/features/continuity';
import type { FieldReport, SharedProject, Turn } from '@/shared/continuity/project';
import { Button } from '@/shared/ui/button';

type Context = {
  records: Map<string, FieldReport>;
  restricted?: boolean;
  profile?: string;
  p: SharedProject;
  update: (p: SharedProject) => void;
};
const Selection = createContext<{ task: string; select: (id: string) => void }>({
  task: '',
  select: () => {},
});
const History = createContext<ReactNode>(null);
export function useScope() {
  return useContext(Selection).task;
}
export function Scope({ project }: { project: SharedProject }) {
  const { task, select } = useContext(Selection);
  return (
    <div className="dosp-scope">
      {project.tasks.length > 60 ? (
        <ScopePicker tasks={project.tasks} task={task} select={select} />
      ) : (
        <label className="mx-auto mb-4 flex max-w-[46rem] items-center gap-2 text-sm text-muted">
          Consultar
          <select
            className="rounded-control border border-line bg-canvas p-2 text-ink"
            value={task}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">Toda la obra</option>
            {project.tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {useContext(History)}
    </div>
  );
}
type ProposalProps = Omit<Context, 'records'> & { turn: Turn };
function ScheduleEffects({ changes, p }: { changes: Turn['dateChanges']; p: SharedProject }) {
  const [expanded, toggle] = useState(false);
  if (!changes?.length) return null;
  const names = new Map(p.tasks.map((t) => [t.id, t.title]));
  return (
    <section
      aria-label="Impacto en el programa"
      className="date-impact overflow-auto rounded-control border border-line"
    >
      <table className="w-full text-left text-sm">
        <caption className="bg-raised p-3 text-left font-semibold">
          {changes.length === 1
            ? 'Una actividad cambia de fecha'
            : changes.length + ' actividades cambian de fecha'}
        </caption>
        <thead>
          <tr>
            {['Actividad', 'Antes', 'Después'].map((c) => (
              <th key={c} className="p-2 text-muted">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {changes.slice(0, expanded ? undefined : 4).map((c) => (
            <tr key={c.id} className="border-t border-line">
              <th className="p-2">{names.get(c.id) ?? 'Actividad retirada'}</th>
              <td data-label="Antes" className="p-2">
                {displayDate(c.before)}
              </td>
              <td data-label="Después" className="p-2 font-medium">
                {displayDate(c.after)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {changes.length > 4 && (
        <Button variant="ghost" onClick={() => toggle(!expanded)}>
          {expanded ? 'Ver menos' : 'Ver todas'}
        </Button>
      )}
    </section>
  );
}
function saveState({ p, turn, update }: ProposalProps, status: Turn['status'], body = turn.body) {
  update({ ...p, turns: p.turns?.map((t) => (t === turn ? { ...t, status, body } : t)) });
}
function Proposal(props: ProposalProps) {
  const { p, turn, update } = props;
  const [date, setDate] = useState(turn.body);
  const { proposal, reason } = previewDate(p, turn, date);
  const task = p.tasks.find((t) => t.id === turn.taskId)!;
  const stale = task.due !== turn.original;
  const changes = proposal.turns?.find((t) => t.created === turn.created)?.dateChanges;
  return (
    <div tabIndex={-1} className="studio-result space-y-3">
      <p>
        Reprogramar <strong>{task.title}</strong> · {displayDate(task.due)}
      </p>
      {stale ? (
        <p role="alert">La fecha cambió. Prepara otra propuesta.</p>
      ) : (
        <label className="flex flex-wrap items-center gap-2">
          Nueva fecha
          <input
            className="rounded-control border border-line p-2"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
      )}
      {date && !stale && proposal === p && (
        <p role="alert">{date === task.due ? 'Elige una fecha diferente.' : reason}</p>
      )}
      <ScheduleEffects changes={changes} p={p} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={proposal === p} onClick={() => update(proposal)}>
          Confirmar fecha
        </Button>
        <Button variant="secondary" onClick={() => saveState(props, 'paused', date)}>
          Pausar
        </Button>
        <Button variant="ghost" onClick={() => saveState(props, 'canceled')}>
          Descartar
        </Button>
      </div>
    </div>
  );
}
function effectiveChanges(turn: Turn) {
  return turn.status === 'undone'
    ? turn.dateChanges?.map((c) => ({ id: c.id, before: c.after, after: c.before }))
    : turn.dateChanges;
}
function ScheduleReply(props: ProposalProps) {
  const { turn, p, update, restricted } = props;
  if (!restricted && turn.status === 'review')
    return <Proposal key={turn.created + turn.body} {...props} />;
  const previous = undoDate(p, turn);
  return (
    <article className="studio-result space-y-3">
      <p>{dateStatus(turn)}</p>
      <ScheduleEffects changes={effectiveChanges(turn)} p={p} />
      {!restricted && turn.status === 'paused' && (
        <Button variant="secondary" onClick={() => saveState(props, 'review')}>
          Retomar
        </Button>
      )}
      {!restricted &&
        turn.status === 'confirmed' &&
        turn.dateChanges &&
        (previous === p ? (
          <p>El programa cambió. Revisa las fechas antes de volver a programar.</p>
        ) : (
          <Button variant="secondary" onClick={() => update(previous)}>
            Deshacer cambio de fechas
          </Button>
        ))}
    </article>
  );
}
function citations(turn: Turn) {
  return turn.sourceIds ?? (turn.reportId ? [turn.reportId] : []);
}
function ReviewNotice({ created, reports }: { created: string; reports: FieldReport[] }) {
  if (!reports.some((r) => Date.parse(r.reviews?.[0]?.date ?? '') > Date.parse(created)))
    return null;
  return (
    <p className="text-sm text-muted">
      Hubo revisiones posteriores a esta consulta. Las fuentes muestran el estado actual.
    </p>
  );
}
function Response(props: Context & { turn: Turn }) {
  if (showBudget(props.turn))
    return (
      <BudgetResult
        created={props.turn.created}
        key={props.turn.created}
        project={props.p}
        prompt={props.turn.prompt}
      />
    );
  if (props.turn.kind === 'consulta' && asksResources(props.turn.prompt))
    return <ResourceResult tasks={props.p.tasks} turn={props.turn} />;
  if (props.turn.audit && !props.restricted)
    return <AuditReply project={props.p} turn={props.turn} update={props.update} />;
  return <RegularResponse {...props} />;
}
function AnswerText({ turn }: { turn: Turn }) {
  return (
    <>
      {' '}
      <p className="whitespace-pre-wrap">{turn.body}</p>
      {turn.scope === 'task' && asksDelay(turn.prompt) && (
        <Link
          className="inline-flex min-h-11 items-center underline"
          href={'/programa?tarea=' + encodeURIComponent(turn.taskId) + '#' + turn.taskId}
        >
          Ver actividad en Programa →
        </Link>
      )}
      {comparesPlan(turn.prompt) && (
        <Link href="/resumen#avance" className="inline-flex min-h-11 items-center underline">
          Ver avance por actividad →
        </Link>
      )}
    </>
  );
}
function RegularResponse({ restricted, p, turn, update, records }: Context & { turn: Turn }) {
  const [page, setPage] = useState(-1);
  const ids = citations(turn);
  const reports = ids.flatMap((id) => records.get(id) ?? []);
  if (turn.kind === 'meta' && !restricted)
    return <MonitorReply project={p} turn={turn} update={update} />;
  if (turn.kind === 'informe' && !restricted)
    return <ReportReply project={p} turn={turn} update={update} />;
  if (turn.kind === 'aviso')
    return <ReminderReply restricted={restricted} project={p} turn={turn} update={update} />;
  if (asksFiles(turn.prompt)) return <FileAnswer project={p} turn={turn} />;
  if (turn.kind === 'fecha')
    return <ScheduleReply restricted={restricted} p={p} turn={turn} update={update} />;
  return (
    <article tabIndex={-1} className="studio-result space-y-2">
      <AnswerText turn={turn} />
      <InspectionLinks p={p} turn={turn} />
      {reports.length < ids.length && <p>Hay fuentes que ya no están disponibles.</p>}
      <ReviewNotice created={turn.created} reports={reports} />
      <SourcePages page={page} change={setPage} count={reports.length} />
      {(page < 0 ? reports.slice(0, 1) : reports.slice(page * 8, page * 8 + 8)).map((report) => (
        <div
          key={report.id}
          className="flex items-center gap-3 rounded-control border border-line bg-canvas p-3 text-sm"
        >
          <ReportPhotos report={report} compact />
          <Link
            className="flex min-w-0 flex-1 items-center gap-2 hover:underline"
            href={'/evidencia#' + report.id}
          >
            <span className="grid min-w-0 flex-1 gap-1">
              <strong className="truncate">
                {report.title} ·{' '}
                {reviewState(report) === 'Pendiente'
                  ? 'Pendiente de revisión'
                  : reviewState(report)}
              </strong>
              <span className="text-xs text-muted">
                {[measure(report), report.authorName, displayDate(report.date)]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            <span className="shrink-0 font-medium underline">Ver fuente</span>
          </Link>
        </div>
      ))}
    </article>
  );
}
function SourcePages({
  page,
  change,
  count,
}: {
  page: number;
  change: (page: number) => void;
  count: number;
}) {
  if (count < 2) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        aria-expanded={page >= 0}
        onClick={() => change(page < 0 ? 0 : -1)}
      >
        {page < 0 ? 'Revisar ' + count + ' registros' : 'Ocultar registros'}
      </Button>
      {count > 8 && page >= 0 && (
        <>
          <Button variant="secondary" disabled={!page} onClick={() => change(page - 1)}>
            Anterior
          </Button>
          <span aria-live="polite">
            {page * 8 + 1}–{Math.min(count, (page + 1) * 8)} de {count}
          </span>
          <Button
            variant="secondary"
            disabled={(page + 1) * 8 >= count}
            onClick={() => change(page + 1)}
          >
            Siguiente
          </Button>
        </>
      )}
    </div>
  );
}
function dateStatus(turn: Turn) {
  const labels = {
    confirmed: 'Fecha confirmada',
    undone: 'Cambio deshecho',
    paused: 'En pausa',
    canceled: 'Propuesta descartada',
    done: 'Completado',
    review: 'En revisión',
  };
  return turn.status === 'undone'
    ? 'Cambio deshecho · Fecha restaurada · ' + displayDate(turn.original)
    : labels[turn.status] + ' · ' + displayDate(turn.body);
}
function messages(ctx: Context, selected: string, active: string[]): ChatMessage[] {
  return (ctx.p.turns ?? [])
    .filter(
      (t) =>
        active.includes(t.created) && (!selected || t.taskId === selected || t.scope === 'project'),
    )
    .flatMap((turn) => [
      { role: 'user', text: turn.prompt, id: 'q' + turn.created },
      {
        role: 'agent',
        text: turn.body,
        id: 'a' + turn.created,
        result: <Response {...ctx} turn={turn} />,
      },
    ]);
}
const stages = {
  review: 'Por revisar',
  paused: 'En pausa',
  done: 'Consulta',
  confirmed: 'Confirmado',
  undone: 'Deshecho',
  canceled: 'Descartado',
};
function stageName(t: Turn) {
  if (t.audit) return auditLabels[t.status];
  return t.kind === 'informe' && t.status === 'done' ? 'Informe' : stages[t.status];
}
const pendingTurn = (t: Turn) => t.status === 'review' || t.status === 'paused';
function normalized(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}
function HistoryList({ ctx, turns }: { ctx: Context; turns: Turn[] }) {
  const {
    expanded,
    expand,
    query,
    set,
    limit,
    show,
    pendingOnly,
    filter,
    chosen,
    pick,
    panel,
    scroll,
  } = useHistoryState(ctx);
  const tasks = useMemo(() => new Map(ctx.p.tasks.map((t) => [t.id, t.title])), [ctx.p.tasks]);
  if (!turns.length) return null;
  const pending = turns.filter(pendingTurn).length;
  const term = normalized(query);
  const filtered = turns
    .filter(
      (t) =>
        (!pendingOnly || pendingTurn(t)) &&
        normalized([t.prompt, t.body, tasks.get(t.taskId), stageName(t)].join(' ')).includes(term),
    )
    .reverse();
  const selected = filtered.find((t) => t.created === chosen) ?? filtered[0];
  function reset() {
    show(8);
    pick(undefined);
  }
  return (
    <details
      className="dosp-history w-full"
      open={expanded}
      onToggle={(e) => expand(e.currentTarget.open)}
    >
      <summary>
        Historial · {turns.length}
        {pending ? ' · ' + pending + (pending === 1 ? ' pendiente' : ' pendientes') : ''}
      </summary>
      <section
        aria-label="Conversaciones anteriores"
        ref={panel}
        onClickCapture={(e) => {
          if ((e.target as HTMLElement).closest('a')) scroll(e.currentTarget.scrollTop);
        }}
      >
        <div className="mb-3 flex flex-wrap gap-2">
          {['Todo', 'Pendientes · ' + pending].map((label, i) => (
            <Button
              key={i}
              size="sm"
              variant={pendingOnly === Boolean(i) ? 'primary' : 'secondary'}
              aria-pressed={pendingOnly === Boolean(i)}
              onClick={() => {
                filter(Boolean(i));
                reset();
              }}
            >
              {label}
            </Button>
          ))}
          <input
            className="min-w-0 grow basis-48 rounded-control border border-line bg-canvas px-3 py-2"
            type="search"
            aria-label="Buscar en el historial"
            placeholder="Actividad, mensaje o estado"
            value={query}
            onChange={(e) => {
              set(e.target.value);
              reset();
            }}
          />
        </div>
        {!selected ? (
          <p role="status">
            {pendingOnly && !term ? 'No hay propuestas pendientes.' : 'No hay coincidencias.'}
          </p>
        ) : (
          <div className="session-index">
            <select
              className="session-picker min-w-0 w-full rounded-control border border-line bg-canvas p-2"
              aria-label="Conversación seleccionada"
              value={selected.created}
              onChange={(e) => pick(e.target.value)}
            >
              {filtered.slice(0, limit).map((t) => (
                <option key={t.created} value={t.created}>
                  {stageName(t)} · {t.prompt} · {displayDate(t.created)}
                </option>
              ))}
            </select>
            {filtered.length > limit && (
              <Button
                className="session-picker"
                variant="secondary"
                onClick={() => show(limit + 8)}
              >
                Ver más conversaciones
              </Button>
            )}
            <div className="session-choices" aria-label="Resultados del historial" role="group">
              {filtered.slice(0, limit).map((t) => (
                <button
                  type="button"
                  key={t.created}
                  aria-pressed={selected.created === t.created}
                  onClick={() => pick(t.created)}
                >
                  <strong className="block truncate">{t.prompt}</strong>
                  <span className="block truncate text-xs text-muted">
                    {stageName(t)} · {t.scope === 'project' ? 'Toda la obra' : tasks.get(t.taskId)}
                  </span>
                  <time className="text-xs text-muted" dateTime={t.created}>
                    {displayDate(t.created)}
                  </time>
                </button>
              ))}
              {filtered.length > limit && (
                <Button variant="secondary" onClick={() => show(limit + 8)}>
                  Ver más conversaciones
                </Button>
              )}
            </div>
            <div className="min-w-0 space-y-2" key={selected.created}>
              <p className="font-semibold">{selected.prompt}</p>
              <PastResponse ctx={ctx} turn={selected} expanded={expanded} />
            </div>
          </div>
        )}
      </section>
    </details>
  );
}
function guestReply(turn: Turn): Turn {
  return turn.kind !== 'consulta'
    ? {
        ...turn,
        kind: 'consulta',
        status: 'done',
        body:
          turn.kind === 'meta'
            ? 'El perfil de gestión puede activar seguimientos.'
            : turn.kind === 'informe'
              ? 'El perfil de gestión puede preparar informes.'
              : turn.kind === 'aviso'
                ? 'El perfil de gestión puede programar avisos.'
                : 'El perfil de gestión puede reprogramar actividades.',
      }
    : turn;
}
function editor(
  memory: ReturnType<typeof usePrivateMemory>,
  project: SharedProject,
  restricted?: boolean,
) {
  return (
    memory.request &&
    !restricted && (
      <MemoryEditor
        site={project.id}
        title={[project.name, project.tasks.find((t) => t.id === memory.request?.task)?.title]
          .filter(Boolean)
          .join(' · ')}
        request={memory.request}
        close={() => memory.open(undefined)}
      />
    )
  );
}
export function SharedSession({
  member,
  restricted,
  project,
  update,
  taskId,
  proposal,
  children,
}: {
  member?: string;
  restricted?: boolean;
  project?: SharedProject;
  taskId?: string;
  proposal?: string;
  update: Context['update'];
  children: ReactNode;
}) {
  const memory = usePrivateMemory(project, restricted);
  const [active, mark] = useActiveSession(project, member, proposal, taskId);
  const [selections, set] = useState<Record<string, string>>({});
  const [local, setLocal] = useState<Record<string, Turn[]>>({});
  const records = useMemo(
    () => new Map(project?.reports.map((r) => [r.id, r])),
    [project?.reports],
  );
  if (!project) return children;
  const task = selections[project.id] ?? initialTask(project.id, taskId);
  function select(id: string) {
    sessionStorage.setItem('task:' + project!.id, id);
    set({ ...selections, [project!.id]: id });
  }
  const extra = restricted ? (local[project.id] ?? []) : [];
  const ctx = {
    profile: member,
    records,
    p: { ...project, turns: restricted ? extra : (project.turns ?? []) },
    update,
    restricted,
  };
  function send(text: string) {
    if (memory.capture(text, task)) return;
    const turn = respond(ctx.p, text, task, member);
    mark([...active, turn.created]);
    if (restricted) {
      setLocal({
        ...local,
        [ctx.p.id]: [...extra, guestReply(turn)],
      });
      return;
    }
    if (turn.scope === 'task' && task && turn.taskId !== task) select(turn.taskId);
    update({ ...ctx.p, turns: [...(ctx.p.turns ?? []), turn] });
  }
  const history = ctx.p.turns.filter(
    (t) => !active.includes(t.created) && (!task || t.taskId === task || t.scope === 'project'),
  );
  return (
    <History.Provider
      value={
        <>
          {!restricted && (
            <>
              <Button size="sm" variant="secondary" onClick={() => memory.open({ text: '', task })}>
                Mi memoria
              </Button>
              <Maintenance key={project.id} project={project} />
            </>
          )}
          <HistoryList ctx={ctx} turns={history} />
        </>
      }
    >
      <Selection.Provider value={{ task, select }}>
        <Session.Provider
          value={{ send, attachments: false, messages: messages(ctx, task, active) }}
        >
          {!restricted && <AuditRunner project={project} update={update} />}
          {children}
          {editor(memory, project, restricted)}
        </Session.Provider>
      </Selection.Provider>
    </History.Provider>
  );
}

function initialTask(id: string, task?: string) {
  return task ?? sessionStorage.getItem('task:' + id) ?? '';
}

function useHistoryState(ctx: Context) {
  const key = ctx.p.id + (ctx.restricted ? ':guest:' + ctx.profile : ':owner');
  const [expanded, expand] = useViewValue(key, 'history-open', false);
  const [query, set] = useViewValue(key, 'history-query', '');
  const [limit, show] = useViewValue(key, 'history-limit', 8);
  const [pendingOnly, filter] = useViewValue(key, 'history-pending', false);
  const [chosen, pick] = useViewValue<string | undefined>(key, 'history-choice', undefined);
  const [position, scroll] = useViewValue(key, 'history-scroll', 0);

  const panel = useRef<HTMLElement>(null);
  const origin = useRef({ expanded, position });
  useEffect(() => {
    if (!origin.current.expanded) return;
    const frame = requestAnimationFrame(() => {
      const section = panel.current;
      if (!section) return;
      section.scrollTop = origin.current.position;
      section.closest('details')?.scrollIntoView?.({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return {
    expanded,
    expand,
    query,
    set,
    limit,
    show,
    pendingOnly,
    filter,
    chosen,
    pick,
    panel,
    scroll,
  };
}
function useActiveSession(
  project?: SharedProject,
  member?: string,
  proposal?: string,
  taskId?: string,
) {
  return useViewValue<string[]>(
    JSON.stringify([project?.id, member, proposal, taskId]),
    'session-active',
    proposal ? [proposal] : [],
  );
}

function showBudget(t: Turn) {
  return (
    t.kind === 'consulta' && t.scope === 'project' && asksBudget(t.prompt) && !asksFiles(t.prompt)
  );
}

function PastResponse({ ctx, turn, expanded }: { ctx: Context; turn: Turn; expanded: boolean }) {
  if (!expanded && showBudget(turn)) return null;
  return <Response {...ctx} turn={turn} />;
}

function InspectionLinks({ p, turn }: { p: SharedProject; turn: Turn }) {
  return (
    <>
      {turn.inspectionIds?.map((id) => {
        const item = p.threads?.find((t) => t.id === id);
        return item ? (
          <Link
            key={id}
            className="block py-2 text-sm underline"
            href={'/resumen?vista=control#' + id}
          >
            Abrir inspección · {item.events[0]?.note}
          </Link>
        ) : (
          <p key={id}>Inspección no disponible</p>
        );
      })}
    </>
  );
}
