'use client';
import { Command } from './command';
import { Sources } from './sources';
import { useFinance } from './operations/ledger';
import { storeFiles } from './operations/vault';
import { useTeam } from './operations/team';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Session, type ChatFile, type ChatMessage } from '@/features/assistant';
import { createGoal, type Context, type Goal, type Kind } from './goals';
import { validProgress, patch, transition, update } from './actions';
import { answer } from './answer';
import { brief } from './journal';

const titles: Record<Kind, string> = {
  handoff: 'Importar del móvil',
  field: 'Registro de campo',
  report: 'Reporte semanal',
  tasks: 'Plan de trabajo',
  memory: 'Preferencia de obra',
  alert: 'Alerta',
  risk: 'Revisión de riesgos',
  schedule: 'Plan de obra',
  connector: 'Paquete de integración',
  reminder: 'Agenda',
  answer: 'Lectura de obra',
  safety: 'Revisión técnica necesaria',
  comparison: 'Comparación de revisiones',
};
const approvals: Partial<Record<Kind, string>> = {
  field: 'Guardar en bitácora',
  report: 'Guardar reporte',
  tasks: 'Aprobar tareas',
  memory: 'Recordar',
  alert: 'Aprobar alerta',
  connector: 'Preparar paquete local',
  reminder: 'Programar',
};
type Execute = (action: () => void) => void;
type Props = { goal: Goal; ctx: Context; execute: Execute };
function exportFile(goal: Goal) {
  const connector = goal.kind === 'connector';
  const content = connector
    ? JSON.stringify({ mode: 'local', at: goal.at, content: goal.body }, null, 2)
    : goal.body;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  link.download = titles[goal.kind] + (connector ? '.json' : '.txt');
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function FieldInputs({
  goal,
  work,
  edit,
}: {
  goal: Goal;
  work: Context['work'];
  edit: (values: Partial<Goal>) => void;
}) {
  return (
    <>
      <label>
        Actividad
        <select
          className="studio-input"
          value={goal.activity ?? ''}
          onChange={(e) => edit({ activity: e.target.value })}
        >
          <option value="">Nota general</option>
          {work.activities.map((a, i) => (
            <option key={i} value={JSON.stringify([a.program, a.name])}>
              {a.name} · {a.program}
            </option>
          ))}
        </select>
      </label>
      <label>
        Avance acumulado (%)
        <input
          className="studio-input"
          type="number"
          min="0"
          max="100"
          value={goal.progress ?? ''}
          onChange={(e) =>
            edit({ progress: e.target.value === '' ? undefined : Number(e.target.value) })
          }
        />
      </label>
    </>
  );
}
function valid(goal: Goal) {
  return Boolean(
    goal.body.trim() && goal.due && (goal.kind !== 'field' || validProgress(goal.progress)),
  );
}
function Decision(props: Props) {
  const { goal, ctx, execute } = props;
  const { canEdit } = useTeam(ctx.work.id);
  if (canEdit) return <Review {...props} />;
  function discard() {
    execute(() =>
      update(ctx.work.id, (t) => ({ ...t, goals: t.goals.filter((g) => g.id !== goal.id) })),
    );
  }
  return (
    <>
      <p className="text-sm text-muted">
        {goal.viewer ? 'Borrador personal · no modifica la obra' : 'Solo lectura'}
      </p>
      <p className="whitespace-pre-wrap">{goal.body}</p>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => exportFile(goal)}>
          {goal.stage === 'review' ? 'Descargar borrador' : 'Descargar'}
        </button>
        {goal.viewer && goal.stage === 'review' ? (
          <button
            onClick={() => execute(() => patch(ctx.work.id, goal.id, { stage: 'cancelled' }))}
          >
            Cancelar
          </button>
        ) : null}
        {goal.viewer && goal.stage === 'cancelled' ? (
          <button onClick={discard}>Descartar borrador</button>
        ) : null}
      </div>
    </>
  );
}
function Review({ goal, ctx, execute }: Props) {
  const edit = (values: Partial<Goal>) => execute(() => patch(ctx.work.id, goal.id, values));
  const move = (stage: Goal['stage']) => execute(() => transition(ctx.work.id, goal.id, stage));
  if (goal.stage === 'cancelled') return <button onClick={() => move('review')}>Reanudar</button>;
  if (goal.stage !== 'review') return <Delivered goal={goal} onUndo={() => move('cancelled')} />;
  return (
    <>
      {goal.kind === 'field' ? <FieldInputs goal={goal} work={ctx.work} edit={edit} /> : null}
      {goal.kind === 'connector' ? (
        <p>
          Vista previa sin conexión. Solo se prepara un archivo JSON para descargar. No se enviarán
          datos.
        </p>
      ) : null}
      <textarea
        className="studio-input"
        aria-label="Contenido de la propuesta"
        maxLength={24000}
        rows={goal.kind === 'report' ? 9 : 3}
        value={goal.body}
        onChange={(e) => edit({ body: e.target.value })}
      />
      {goal.kind === 'reminder' ? (
        <div className="grid gap-2">
          <label>
            Hora local
            <input
              className="studio-input"
              type="datetime-local"
              value={goal.due}
              onChange={(e) => edit({ due: e.target.value })}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={goal.weekly}
              onChange={(e) => edit({ weekly: e.target.checked })}
            />{' '}
            Repetir cada semana
          </label>
          <span>Se revisa al abrir la obra y mientras permanezca abierta.</span>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button data-primary="" disabled={!valid(goal)} onClick={() => move('approved')}>
          {approvals[goal.kind]}
        </button>
        <button onClick={() => move('cancelled')}>Cancelar</button>
      </div>
    </>
  );
}
function Delivered({ goal, onUndo }: { goal: Goal; onUndo: () => void }) {
  return (
    <>
      <p className="whitespace-pre-wrap">{goal.body}</p>
      {goal.kind === 'reminder' ? (
        <p>
          {goal.stage === 'done' ? 'Recordatorio activado' : goal.due.replace('T', ' · ')}{' '}
          {goal.weekly ? '· Semanal' : ''}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        {goal.kind === 'field' ? (
          <Link href={'/campo#' + goal.id}>Ver en campo · {goal.progress}%</Link>
        ) : null}
        {['tasks', 'alert'].includes(goal.kind) ? (
          <Link href={'/alertas#' + goal.id}>Ver en alertas</Link>
        ) : null}
        {['connector', 'report', 'tasks'].includes(goal.kind) ? (
          <button data-primary="" onClick={() => exportFile(goal)}>
            Descargar
          </button>
        ) : null}
        <button onClick={onUndo}>Deshacer</button>
      </div>
    </>
  );
}
const phase = {
  review: 'En revisión',
  approved: 'Guardado local',
  cancelled: 'Cancelado',
  done: 'Resultado',
};
function Result(props: Props) {
  const { goal, ctx } = props;
  return (
    <article tabIndex={-1} className="studio-result" id={'run-' + goal.id}>
      <header className="flex flex-wrap items-center justify-between gap-1">
        <div className="min-w-0">
          <div className="sm:hidden truncate text-xs font-medium text-primary mb-1">
            {ctx.work.name}
          </div>
          <h3 className="font-display text-base font-semibold">{titles[goal.kind]}</h3>
        </div>
        <span className="text-xs text-muted">{phase[goal.stage]}</span>
      </header>
      {approvals[goal.kind] ? <Decision {...props} /> : <p>{goal.body}</p>}
      <Sources goal={goal} work={ctx.work} />
      {goal.files?.length ? (
        <p className="text-xs text-muted">
          {goal.files.map((f, i) =>
            f.doc ? (
              <Link
                key={i}
                className="block"
                href={'/resumen?vista=archivos&archivo=' + encodeURIComponent(f.doc)}
              >
                Abrir original · {f.name}
              </Link>
            ) : (
              <span key={i}>Solo referencia: {f.name}</span>
            ),
          )}
          Los originales no se interpretan automáticamente.
        </p>
      ) : null}
      {goal.link ? <Link href={goal.link.href}>{goal.link.label}</Link> : null}
      <details>
        <summary>Fuentes y alcance</summary>
        <p className="mt-2">
          {ctx.work.name} · {new Date(goal.at).toLocaleString('es-MX')}
        </p>
        <div className="mt-2 flex flex-wrap gap-3">
          <Link href="/programa">Programa</Link>
          <Link href="/evidencia">Evidencia</Link>
          <Link href="/campo">Bitácora</Link>
        </div>
        <p className="mt-2 text-xs text-muted">
          Lectura local. No se enviaron datos ni se consultaron servicios externos.
        </p>
      </details>
    </article>
  );
}

function contextual(q: string, ctx: Context) {
  const selected = new URLSearchParams(window.location.search).get('incidencia');
  if (selected && /esta incidencia|este folio|esta observacion/.test(q))
    return answer('INC-' + selected, ctx.work, ctx.entries);
  if (/inspeccion|solicitud de informacion|acuerdo|\brfi\b/.test(q)) {
    const pending = ctx.entries.filter((r) => r.control);
    return {
      text:
        'Seguimientos pendientes: ' +
        pending.length +
        '. ' +
        pending
          .slice(0, 4)
          .map((r) => r.title + ' · ' + r.body)
          .join(' / '),
      link: { href: '/resumen?vista=control', label: 'Ver seguimientos' },
    };
  }
  if (/archivos?|documentos?|carpetas?|planos?/.test(q))
    return {
      text: 'Los originales y sus anotaciones se conservan en el navegador, separados por obra y versión.',
      link: { href: '/resumen?vista=archivos', label: 'Explorar archivos' },
    };
  if (/invitaciones|invitar|miembros|permisos|portafolio/.test(q))
    return {
      text: 'Las invitaciones se revisan y aceptan de forma local. No se enviarán correos.',
      link: { href: '/resumen?vista=equipo', label: 'Ver equipo' },
    };
}
function prepare(text: string, ctx: Context, files?: ChatFile[]) {
  const goal = createGoal(text, ctx);
  const question = text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const match = brief(ctx.work, ctx.entries).find(
    (r) => r.prompt === text || r.keywords.some((k) => question.includes(k)),
  );
  if (goal.kind === 'answer' && match && !answer(text, ctx.work, ctx.entries)) {
    goal.body = match.text;
    goal.link = match.link;
  }
  if (
    goal.kind === 'answer' &&
    ctx.financial &&
    /costos?|presupuesto|financier|estimaciones/.test(question)
  ) {
    goal.body = ctx.financial;
    goal.link = { href: '/resumen?vista=costos', label: 'Revisar costos' };
  }
  const local = goal.kind === 'answer' ? contextual(question, ctx) : undefined;
  if (local) {
    goal.body = local.text;
    goal.link = local.link;
  }
  goal.files = files;
  return goal;
}
export function Studio({
  ctx,
  children,
  panel,
}: {
  ctx: Context;
  children: ReactNode;
  panel?: boolean;
}) {
  const { canEdit, current } = useTeam(ctx.work.id);
  const viewer = canEdit ? undefined : current?.email;
  const visible = {
    ...ctx.thread,
    goals: ctx.thread.goals.filter((g) => !g.viewer || g.viewer === viewer),
  };
  const { money, total, data } = useFinance(ctx.work.id);
  const financial = data.lines.length
    ? 'Presupuesto: ' +
      money(total.budget) +
      ' · Estimado aprobado: ' +
      money(total.earned) +
      ' · Costo real aprobado: ' +
      money(total.cost)
    : 'Todavía no hay conceptos presupuestados.';
  const [error, notify] = useState('');
  function execute(action: () => void) {
    try {
      action();
      notify('');
    } catch {
      notify('No se pudo guardar. Revisa el espacio disponible y vuelve a intentarlo.');
    }
  }
  const [activity, signal] = useState<'thinking' | 'reading' | 'building'>();
  async function send(text: string, files?: ChatFile[]) {
    if (activity) return;
    if (files?.length) {
      if (!canEdit) {
        notify('Modo de consulta: no se pueden añadir adjuntos.');
        return;
      }
      try {
        signal('thinking');
        const items = await storeFiles(
          ctx.work.id,
          files.flatMap((f) => (f.source ? [f.source] : [])),
          'Dosp',
          signal,
        );
        files = items.map(({ file, id }) => ({
          doc: id,
          name: file.name,
          kind: file.type.startsWith('image/') ? 'image' : 'file',
        }));
      } catch {
        notify(
          'No se guardaron los adjuntos. Revisa el espacio disponible y vuelve a seleccionarlos.',
        );
        return;
      } finally {
        signal(undefined);
      }
    }
    if (text.trim())
      execute(() =>
        update(ctx.work.id, (thread) => ({
          ...thread,
          goals: [
            ...thread.goals,
            { ...prepare(text, { ...ctx, thread: visible, financial }, files), viewer },
          ],
        })),
      );
  }
  const messages: ChatMessage[] = visible.goals.flatMap((goal) => [
    { role: 'user', id: 'input-' + goal.id, text: goal.prompt, files: goal.files },
    {
      role: 'agent',
      id: goal.id,
      text: goal.body,
      result: <Result ctx={ctx} goal={goal} execute={execute} />,
    },
  ]);
  return (
    <Session.Provider value={{ messages, send, activity }}>
      {error ? (
        <p role="alert" className="bg-danger-bg p-3 text-danger">
          {error}
        </p>
      ) : null}
      {panel ? null : (
        <Command
          thread={visible}
          send={send}
          setBrief={
            !canEdit
              ? undefined
              : (brief) => execute(() => update(ctx.work.id, (t) => ({ ...t, brief })))
          }
        />
      )}
      {children}
    </Session.Provider>
  );
}
