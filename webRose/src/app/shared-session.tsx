'use client';
import { useState, createContext, useContext, type ReactNode } from 'react';
import { measure, displayDate, reviewState } from '@/shared/continuity/display';
import { ReportPhotos } from '@/shared/continuity/report-photos';
import Link from 'next/link';
import { Session, type ChatMessage } from '@/features/assistant';
import { respond, confirmDate } from '@/features/continuity';
import type { SharedProject, Turn } from '@/shared/continuity/project';
import { Button } from '@/shared/ui/button';

type Context = { restricted?: boolean; p: SharedProject; update: (p: SharedProject) => void };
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
      {useContext(History)}
    </div>
  );
}
function Proposal({ p, turn, update }: Context & { turn: Turn }) {
  const [date, setDate] = useState(turn.body);
  const proposal = confirmDate(p, turn, date);
  const task = p.tasks.find((t) => t.id === turn.taskId)!;
  const stale = task.due !== turn.original;
  function cancel() {
    update({ ...p, turns: p.turns?.map((t) => (t === turn ? { ...t, status: 'canceled' } : t)) });
  }
  return (
    <div tabIndex={-1} className="studio-result space-y-3 border-l-2 border-primary pl-4">
      <p>
        Reprogramar <strong>{task.title}</strong> · {task.due || 'Sin fecha'}
      </p>
      {stale ? (
        <p role="alert">La fecha cambió. Prepara otra propuesta.</p>
      ) : (
        <input
          className="rounded-control border border-line p-2"
          type="date"
          aria-label="Nueva fecha"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      )}
      <div className="flex gap-2">
        {date && !stale && proposal === p && (
          <span role="alert">Revisa las dependencias del programa.</span>
        )}
        <Button disabled={!date || stale || proposal === p} onClick={() => update(proposal)}>
          Confirmar fecha
        </Button>
        <Button variant="secondary" onClick={cancel}>
          Descartar
        </Button>
      </div>
    </div>
  );
}
function citations(turn: Turn) {
  return turn.sourceIds ?? (turn.reportId ? [turn.reportId] : []);
}
function Response({ restricted, p, turn, update }: Context & { turn: Turn }) {
  const [expanded, setExpanded] = useState(false);
  const ids = citations(turn);
  const records = new Map(p.reports.map((r) => [r.id, r]));
  const reports = ids.flatMap((id) => records.get(id) ?? []);

  if (!restricted && turn.kind === 'fecha' && turn.status === 'review')
    return <Proposal p={p} turn={turn} update={update} />;
  return (
    <article tabIndex={-1} className="studio-result space-y-2">
      <p className="whitespace-pre-wrap">{turn.kind === 'fecha' ? dateStatus(turn) : turn.body}</p>
      {reports.length < ids.length && <p>Hay fuentes que ya no están disponibles.</p>}
      {reports.length > 1 && (
        <Button variant="secondary" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Ocultar registros' : 'Revisar ' + reports.length + ' registros'}
        </Button>
      )}
      {(expanded ? reports : reports.slice(0, 1)).map((report) => (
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
function dateStatus(turn: Turn) {
  const labels = {
    confirmed: 'Fecha confirmada',
    undone: 'Cambio deshecho',
    paused: 'En pausa',
    canceled: 'Propuesta descartada',
    done: 'Completado',
    review: 'En revisión',
  };
  return labels[turn.status] + ' · ' + turn.body;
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
function HistoryList({ ctx, turns }: { ctx: Context; turns: Turn[] }) {
  const [query, set] = useState('');
  if (!turns.length) return null;
  const pending = turns.filter((t) => t.status === 'review').length;
  const filtered = turns
    .filter((t) => (t.prompt + ' ' + t.body).toLowerCase().includes(query.toLowerCase()))
    .reverse();
  return (
    <details className="dosp-history">
      <summary>
        Historial · {turns.length}
        {pending ? ' · ' + pending + ' por revisar' : ''}
      </summary>
      <section aria-label="Conversaciones anteriores">
        <input
          className="mb-3 w-full rounded-control border border-line bg-canvas p-2"
          type="search"
          aria-label="Buscar en el historial"
          placeholder="Buscar en el historial"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
        {!filtered.length && <p>No hay coincidencias.</p>}
        {filtered.map((turn) => (
          <div key={turn.created} className="space-y-2 border-t border-line py-4">
            <time className="text-xs text-muted" dateTime={turn.created}>
              {displayDate(turn.created)}
            </time>
            <p className="font-semibold">{turn.prompt}</p>
            <Response {...ctx} turn={turn} />
          </div>
        ))}
      </section>
    </details>
  );
}
export function SharedSession({
  member,
  restricted,
  project,
  update,
  taskId,
  children,
}: {
  member?: string;
  restricted?: boolean;
  project?: SharedProject;
  taskId?: string;
  update: Context['update'];
  children: ReactNode;
}) {
  const [active, mark] = useState<string[]>([]);
  const [selections, set] = useState<Record<string, string>>({});
  const [local, setLocal] = useState<Record<string, Turn[]>>({});
  if (!project) return children;
  const task =
    taskId ?? selections[project.id] ?? sessionStorage.getItem('task:' + project.id) ?? '';
  function select(id: string) {
    sessionStorage.setItem('task:' + project!.id, id);
    set({ ...selections, [project!.id]: id });
  }
  const extra = restricted ? (local[project.id] ?? []) : [];
  const ctx = {
    p: { ...project, turns: [...(project.turns ?? []), ...extra] },
    update,
    restricted,
  };
  function send(text: string) {
    const turn = respond(ctx.p, text, task, member);
    mark((ids) => [...ids, turn.created]);
    if (restricted) {
      setLocal({
        ...local,
        [ctx.p.id]: [
          ...extra,
          turn.kind === 'fecha'
            ? {
                ...turn,
                kind: 'consulta',
                status: 'done',
                body: 'El perfil de gestión puede reprogramar actividades.',
              }
            : turn,
        ],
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
    <History.Provider value={<HistoryList ctx={ctx} turns={history} />}>
      <Selection.Provider value={{ task, select }}>
        <Session.Provider
          value={{ send, attachments: false, messages: messages(ctx, task, active) }}
        >
          {children}
        </Session.Provider>
      </Selection.Provider>
    </History.Provider>
  );
}
