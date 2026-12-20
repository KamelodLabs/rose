import { displayDate, measure } from '@/shared/continuity/display';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { open } from '@/shared/continuity/workday';
import { Button } from '@/shared/ui/button';
import {
  transitions,
  stage,
  type Action,
  closed,
  reply,
  type Member,
  type Thread,
} from '@/shared/continuity/coordination';
import type { ProgramProps } from './program';
export type Access = ProgramProps & { member?: Member; switchTo?: (name: string) => void };
export const input =
  'min-w-0 max-w-full rounded-control border border-line bg-canvas px-3 py-2 text-sm focus:border-primary';
export const line = 'flex flex-wrap items-center gap-3 border-b border-line py-4';
export const money = (v: number) =>
  v.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
const kinds = ['Consulta', 'Inspección', 'Cambio'] as const;
function closeForm(e: FormEvent) {
  const sheet = e.currentTarget.closest('details');
  if (!sheet) return;
  sheet.open = false;
  sheet.querySelector('summary')?.focus();
}
export function Team({ project, update, member, switchTo }: Access) {
  const members = project.members ?? [];
  const [name, set] = useState('');
  const [role, choose] = useState<Member['role']>('reader');
  const duplicate = members.some((m) => m.name.toLowerCase() === name.trim().toLowerCase());
  function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || duplicate) return;
    update({
      ...project,
      members: [...members, { id: crypto.randomUUID(), name: name.trim(), role }],
    });
    set('');
    closeForm(e);
  }
  return (
    <>
      <p className="text-sm text-muted">
        Los perfiles permiten revisar permisos en esta obra. No se envían invitaciones.
      </p>
      <div className={line}>
        <strong className="grow">Perfil personal · Gestión</strong>
        {member && <Button onClick={() => switchTo?.('')}>Volver al perfil personal</Button>}
      </div>
      {members.map((m) => (
        <div className={line} key={m.name}>
          <span className="profile-glyph" aria-hidden>
            {m.name.slice(0, 1).toUpperCase()}
          </span>
          <div className="grow">
            <h2 className="font-semibold">{m.name}</h2>
            <p className="text-sm text-muted">
              {m.role === 'field'
                ? 'Ejecución'
                : m.role === 'reader'
                  ? 'Lectura'
                  : 'Revisión y decisiones'}{' '}
              · Actividades: {project.tasks.filter((t) => t.owner === m.name).length}
            </p>
          </div>
          <Button variant="secondary" disabled={!!member} onClick={() => switchTo?.(m.name)}>
            {member?.name === m.name ? 'Perfil activo' : 'Ver como ' + m.name}
          </Button>
        </div>
      ))}
      {!member && (
        <details className="action-sheet">
          <summary>Nuevo integrante</summary>
          <form className={line} onSubmit={add}>
            <input
              className={input + ' grow'}
              value={name}
              onChange={(e) => set(e.target.value)}
              placeholder="Nombre del integrante"
              aria-label="Nombre del integrante"
            />
            <select
              className={input}
              value={role}
              aria-label="Permiso"
              onChange={(e) => choose(e.target.value as Member['role'])}
            >
              <option value="field">Ejecución</option>
              <option value="reader">Lectura</option>
              <option value="reviewer">Revisión y decisiones</option>
            </select>
            <Button type="submit" disabled={!name.trim() || duplicate}>
              Agregar al equipo
            </Button>
            {duplicate && <p role="alert">El nombre ya está en el equipo.</p>}
          </form>
        </details>
      )}
      {!member && (
        <>
          <h2 className="font-semibold">Distribución de trabajo</h2>
          {project.tasks.map((t) => (
            <label className={line} key={t.id}>
              <span className="grow">{t.title}</span>
              <select
                className={input}
                value={t.owner ?? ''}
                onChange={(e) =>
                  update({
                    ...project,
                    tasks: project.tasks.map((a) =>
                      a === t ? { ...a, owner: e.target.value || undefined } : a,
                    ),
                  })
                }
              >
                <option value="">Sin responsable</option>
                {[...new Set([t.owner, ...members.map((m) => m.name)])].filter(Boolean).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          ))}
        </>
      )}
    </>
  );
}
function Discussion({ project, update, member, thread }: Access & { thread: Thread }) {
  const [note, set] = useState('');
  const resolved = closed(thread);
  function act(action: Action) {
    update(
      reply(project, thread.id, action, {
        note: note.trim(),
        author: member?.name ?? 'Supervisión web',
      }),
    );
    set('');
  }
  return (
    <article tabIndex={-1} id={thread.id} className="space-y-3 border-l-2 border-line pl-4">
      <p className="text-sm text-muted">
        {thread.kind} · {stage(thread)} · {thread.owner} · {displayDate(thread.due)}
      </p>
      <h3 className="font-semibold">{project.tasks.find((t) => t.id === thread.taskId)?.title}</h3>
      {thread.events.map((e, i) => (
        <div key={i}>
          <p className="text-xs text-muted">
            {e.author} · {e.action} · {displayDate(e.date)}
          </p>
          <p>{e.note}</p>
        </div>
      ))}
      {(!member || member.role === 'reviewer') && (
        <div className="flex flex-wrap gap-2">
          <input
            className={input + ' grow'}
            aria-label="Respuesta"
            placeholder={resolved ? 'Motivo de reapertura' : 'Respuesta o decisión'}
            value={note}
            onChange={(e) => set(e.target.value)}
          />
          {transitions(thread).map((action) => (
            <Button
              key={action}
              variant={action === 'Comentar' ? 'secondary' : 'primary'}
              disabled={!note.trim()}
              onClick={() => act(action)}
            >
              {action}
            </Button>
          ))}
        </div>
      )}
    </article>
  );
}
export function Controls(props: Access) {
  const { project, member, update } = props;
  const [deadline] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [kind, select] = useState<Thread['kind']>('Consulta');
  const [taskId, pick] = useState(project.tasks[0]!.id);
  const [note, set] = useState('');
  const task = project.tasks.find((t) => t.id === taskId)!;
  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!note.trim()) return;
    const data = new FormData(e.currentTarget);
    const thread: Thread = {
      kind,
      id: crypto.randomUUID(),
      taskId,
      owner: String(data.get('owner')).trim() || 'Supervisión web',
      due: String(data.get('due')),
      events: [
        {
          note: note.trim(),
          author: member?.name ?? 'Supervisión web',
          date: new Date().toISOString(),
          action: 'Abrir',
        },
      ],
    };
    update({ ...project, threads: [thread, ...(project.threads ?? [])] });
    set('');
    closeForm(e);
  }
  const hint = {
    Consulta: 'Pregunta técnica',
    Inspección: 'Punto de inspección y criterio de aceptación',
    Cambio: 'Alcance y motivo del cambio',
  };
  return (
    <>
      {(!member || member.role === 'reviewer') && (
        <details className="action-sheet">
          <summary>Nueva solicitud</summary>
          <form className={line} onSubmit={add}>
            <select
              className={input}
              aria-label="Tipo de control"
              value={kind}
              onChange={(e) => select(e.target.value as Thread['kind'])}
            >
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <select
              className={input}
              aria-label="Actividad de control"
              value={taskId}
              onChange={(e) => pick(e.target.value)}
            >
              {project.tasks.map((t) => (
                <option value={t.id} key={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <label className="grid gap-1 text-xs text-muted">
              Responsable
              <input
                name="owner"
                required
                pattern=".*\S.*"
                list="control-team"
                key={taskId}
                defaultValue={task.owner || 'Supervisión web'}
                className={input}
              />
            </label>
            <datalist id="control-team">
              {project.members?.map((m) => (
                <option key={m.name}>{m.name}</option>
              ))}
            </datalist>
            <label className="grid gap-1 text-xs text-muted">
              Vencimiento
              <input
                key={'date' + taskId}
                name="due"
                required
                type="date"
                defaultValue={task.due || deadline}
                className={input}
              />
            </label>
            <input
              aria-label={hint[kind]}
              className={input + ' grow'}
              placeholder={hint[kind]}
              value={note}
              onChange={(e) => set(e.target.value)}
            />
            <Button type="submit" disabled={!note.trim()}>
              Abrir solicitud
            </Button>
          </form>
        </details>
      )}
      {project.threads?.map((t) => (
        <Discussion key={t.id} thread={t} {...props} />
      ))}
    </>
  );
}
const review = '/resumen?vista=control';
const costs = '/resumen?vista=costos';
export function Inbox({ project: p }: ProgramProps) {
  const links = [
    ...(p.threads
      ?.filter((t) => !closed(t))
      .map((t) => [
        review + '#' + t.id,
        t.kind + ' · ' + t.events[0]!.note,
        t.owner + ' · ' + displayDate(t.due),
      ]) ?? []),
    ...(p.claims
      ?.filter((c) => c.status === 'En revisión')
      .map((c) => [
        costs + '#' + c.id,
        'Estimación · ' + money(c.price * c.quantity),
        p.tasks.find((t) => t.id === c.taskId)?.title,
      ]) ?? []),
    ...p.reports
      .filter((r) => (r.mode === 'Incidencia' ? open(r) : r.reviews?.[0]?.status !== 'Aprobado'))
      .map((r) => [
        review + '#' + r.id,
        r.title,
        r.reviews?.[0]?.status ?? 'Pendiente de revisión',
      ]),
  ];
  return (
    <>
      <h2 className="font-semibold">Por atender · {links.length}</h2>
      {links.map(([href, label, detail]) => (
        <Link key={href} href={href!} className={line + ' hover:bg-raised'}>
          <span className="grow">{label}</span>
          <span className="text-sm text-muted">{detail}</span>
        </Link>
      ))}
    </>
  );
}
export function Overview({ project: p }: ProgramProps) {
  const totals = [
    [
      'Programa',
      p.tasks.filter((t) => t.done).length + ' / ' + p.tasks.length + ' terminadas',
      '/programa',
    ],
    ['Bloqueos', p.tasks.filter((t) => t.blocked).length, '/alertas'],
    [
      'Reportes aprobados',
      p.reports.filter((r) => r.reviews?.[0]?.status === 'Aprobado').length,
      review,
    ],
    [
      'Presupuesto',
      p.rates?.length
        ? money(p.rates.reduce((s, r) => s + r.price * r.quantity, 0))
        : 'Sin definir',
      costs,
    ],
  ] as const;
  return (
    <>
      <div className="work-totals">
        {totals.map(([label, value, href]) => (
          <Link
            className="space-y-1 border-t border-line py-4 hover:bg-raised"
            key={label}
            href={href}
          >
            <p className="text-sm text-muted">{label}</p>
            <strong className="text-xl tabular-nums">{value}</strong>
          </Link>
        ))}
      </div>
      <h2 className="font-semibold">Avance por actividad</h2>
      {p.tasks.map((t) => (
        <div className={line} key={t.id}>
          <span className="grow">{t.title}</span>
          {p.reports
            .filter((r) => r.taskId === t.id)
            .map((r) => (
              <Link className="text-sm underline" key={r.id} href={'/evidencia#' + r.id}>
                {measure(r)} · {r.reviews?.[0]?.status ?? 'Pendiente'}
              </Link>
            ))}
        </div>
      ))}
    </>
  );
}
