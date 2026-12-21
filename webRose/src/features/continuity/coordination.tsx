'use client';
import { addressed, mentions } from '@/shared/continuity/mentions';
import { usePage } from './window';
import { Brief, DigestRow } from './brief';
import { Followup } from './followup';
import type { FieldReport } from '@/shared/continuity/project';
import { displayDate, measure, reviewState } from '@/shared/continuity/display';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { open } from '@/shared/continuity/workday';
import { Button } from '@/shared/ui/button';
import {
  permitted,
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
const kinds = [
  'Consulta',
  'Solicitud de información',
  'Inspección',
  'Acuerdo',
  'No conformidad',
  'Aprobación',
  'Cambio',
] as const;
function closeForm(e: FormEvent) {
  const sheet = e.currentTarget.closest('details');
  if (!sheet) return;
  sheet.open = false;
  sheet.querySelector('summary')?.focus();
}
function useAssignments(project: Access['project']) {
  const [query, search] = useState('');
  const page = usePage(
    project.tasks.filter((t) =>
      [t.title, t.owner].join(' ').toLowerCase().includes(query.toLowerCase()),
    ),
    'Páginas de asignaciones',
    query,
  );
  return { query, search, page };
}

function profileLabel(member: Member) {
  if (member.role === 'field') return 'Ejecución';
  return member.role === 'reviewer' ? 'Revisión y decisiones' : 'Lectura';
}
function Roster({ project, member, update, switchTo }: Access) {
  const [query, search] = useState('');
  const [editing, edit] = useState('');
  const people = project.members ?? [];
  const filtered = people.filter((m) =>
    [m.name, m.company, profileLabel(m)]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const page = usePage(filtered, 'Integrantes', query);
  const assignments = new Map<string, number>();
  for (const task of project.tasks)
    if (task.owner) assignments.set(task.owner, (assignments.get(task.owner) ?? 0) + 1);
  return (
    <>
      {people.length > 5 && (
        <input
          type="search"
          aria-label="Buscar integrante"
          placeholder="Nombre, empresa o permiso"
          className={input + ' w-full'}
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {page.controls}
      {page.items.map((m) => (
        <div
          key={m.name}
          id={'person-' + encodeURIComponent(m.name)}
          tabIndex={-1}
          className="border-b border-line py-3"
        >
          <div className="flex items-center gap-3 flex-wrap">
            <span className="profile-glyph" aria-hidden>
              {m.name.slice(0, 1).toUpperCase()}
            </span>
            <div className="grow">
              <h2 className="font-semibold">{m.name}</h2>
              {m.company && (
                <p>
                  {m.company} · {m.trade}
                </p>
              )}
              <p className="text-sm text-muted">
                {m.suspended ? 'Acceso suspendido' : profileLabel(m)} · Actividades:{' '}
                {assignments.get(m.name) ?? 0}
              </p>
            </div>
            {!member && (
              <Button
                variant="secondary"
                aria-expanded={editing === m.name}
                onClick={() => edit(editing === m.name ? '' : m.name)}
              >
                Permisos de {m.name}
              </Button>
            )}
            {!m.suspended && (
              <Button variant="ghost" disabled={!!member} onClick={() => switchTo?.(m.name)}>
                {member?.name === m.name ? 'Perfil activo' : 'Ver como ' + m.name}
              </Button>
            )}
          </div>
          {!member && editing === m.name && (
            <PermissionEditor
              person={m}
              close={() => edit('')}
              save={(next) => {
                update({
                  ...project,
                  members: people.map((current) => (current === m ? next : current)),
                });
                edit('');
              }}
            />
          )}
        </div>
      ))}
    </>
  );
}
const permissionText = {
  reader: 'Puede consultar la obra. No puede registrar avances ni aprobar reportes.',
  field: 'Puede registrar avances, evidencias e incidencias. No puede aprobar reportes.',
  reviewer: 'Puede revisar reportes y registrar decisiones. No puede modificar el programa.',
};
function PermissionEditor({
  person,
  save,
  close,
}: {
  person: Member;
  save: (m: Member) => void;
  close: () => void;
}) {
  const [original] = useState(() => JSON.stringify(person));
  const [role, select] = useState(person.role);
  const [suspended, pause] = useState(!!person.suspended);
  const stale = original !== JSON.stringify(person);
  const changed = role !== person.role || suspended !== !!person.suspended;
  function apply() {
    if (stale || !changed) return;
    const entry = {
      at: new Date().toISOString(),
      from: { role: person.role, suspended: !!person.suspended },
      to: { role, suspended },
      device: 'web' as const,
    };
    save({ ...person, role, suspended, changes: [entry, ...(person.changes ?? [])] });
  }
  return (
    <div className="mt-3 grid gap-3 rounded-control bg-raised p-4">
      <label className="grid gap-1">
        Permiso en esta obra
        <select
          className={input}
          value={role}
          onChange={(e) => select(e.target.value as Member['role'])}
        >
          <option value="reader">Lectura</option>
          <option value="field">Ejecución</option>
          <option value="reviewer">Revisión y decisiones</option>
        </select>
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5"
          checked={suspended}
          onChange={(e) => pause(e.target.checked)}
        />
        Suspender invitación
      </label>
      <p className="text-sm">
        {suspended
          ? 'Al sincronizar, se cerrará la sesión de invitado. Se conservan sus registros y asignaciones.'
          : permissionText[role]}
      </p>
      {stale && <p role="alert">Los permisos cambiaron. Vuelve a abrir la ficha.</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={stale || !changed} onClick={apply}>
          Guardar permisos
        </Button>
        <Button variant="ghost" onClick={close}>
          Cancelar
        </Button>
      </div>
      {!!person.changes?.length && (
        <details>
          <summary>Historial de permisos · {person.changes.length}</summary>
          {person.changes.map((c) => (
            <p key={c.at} className="py-2 text-sm">
              {displayDate(c.at)} ·{' '}
              {c.from.suspended ? 'Suspendido' : profileLabel({ ...person, role: c.from.role })} →{' '}
              {c.to.suspended ? 'Suspendido' : profileLabel({ ...person, role: c.to.role })} ·{' '}
              {c.device === 'web' ? 'Web' : 'Móvil'}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
export function Team({ project, update, member, switchTo }: Access) {
  const members = project.members ?? [];
  const [name, set] = useState('');
  const { query, search, page } = useAssignments(project);
  const [company, companyName] = useState('');
  const [trade, relationship] = useState<Member['trade']>('Interno');
  const [role, choose] = useState<Member['role']>('reader');
  const duplicate = members.some((m) => m.name.toLowerCase() === name.trim().toLowerCase());
  function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || duplicate) return;
    update({
      ...project,
      members: [
        ...members,
        { id: crypto.randomUUID(), name: name.trim(), role, company: company.trim(), trade },
      ],
    });
    set('');
    companyName('');
    closeForm(e);
  }
  return (
    <>
      <p className="text-sm text-muted">
        Los perfiles permiten revisar permisos en esta obra. No se envían invitaciones.
      </p>
      <div className={line}>
        <strong className="grow">
          {member ? member.name + ' · ' + profileLabel(member) : 'Perfil personal · Gestión'}
        </strong>
        {member && switchTo && (
          <Button onClick={() => switchTo('')}>Volver al perfil personal</Button>
        )}
      </div>
      <Roster project={project} update={update} member={member} switchTo={switchTo} />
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
            <input
              aria-label="Empresa"
              placeholder="Empresa"
              className={input}
              value={company}
              onChange={(e) => companyName(e.target.value)}
            />
            <select
              aria-label="Relación"
              className={input}
              value={trade}
              onChange={(e) => relationship(e.target.value as Member['trade'])}
            >
              {['Interno', 'Contratista', 'Subcontratista'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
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
          {project.tasks.length > 40 && (
            <input
              type="search"
              aria-label="Buscar asignaciones"
              placeholder="Actividad o responsable"
              className={input}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          )}
          {page.controls}
          {page.items.map((t) => (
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
function Mention({
  members,
  note,
  set,
}: {
  members?: Member[];
  note: string;
  set: (text: string) => void;
}) {
  const active = members?.filter((m) => !m.suspended);
  if (!active?.length) return null;
  return (
    <select
      className={input}
      aria-label="Mencionar"
      value=""
      onChange={(e) => {
        if (e.target.value) set((note.trimEnd() + ' @' + e.target.value + ' ').trimStart());
      }}
    >
      <option value="">Mencionar</option>
      {active.map((m) => (
        <option key={m.name}>{m.name}</option>
      ))}
    </select>
  );
}
function Discussion({ project, update, member, thread }: Access & { thread: Thread }) {
  const [note, set] = useState('');
  const resolved = closed(thread);
  const actions = permitted(thread, member);
  const source = project.reports.find((r) => r.id === thread.reportId);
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
      {source && (
        <Link className="underline" href={'/evidencia#' + source.id}>
          {source.files[thread.fileIndex ?? -1]?.name ?? source.note}
        </Link>
      )}
      {thread.events.map((e, i) => (
        <div key={i}>
          <p className="text-xs text-muted">
            {e.author} · {e.action} · {displayDate(e.date)}
          </p>
          <p>{e.note}</p>
        </div>
      ))}
      {!member && <Followup project={project} update={update} thread={thread} />}
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <input
            className={input + ' grow'}
            aria-label="Respuesta"
            placeholder={resolved ? 'Motivo de reapertura' : 'Respuesta o decisión'}
            value={note}
            onChange={(e) => set(e.target.value)}
          />
          <Mention members={project.members} note={note} set={set} />
          {actions.map((action) => (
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
export function ContextThreads({
  taskId,
  report,
  ...props
}: Access & { taskId: string; report?: FieldReport }) {
  const { project, member, update } = props;
  const [note, set] = useState('');
  const [file, pick] = useState('');
  const matches =
    project.threads?.filter((t) => t.taskId === taskId && (!report || t.reportId === report.id)) ??
    [];
  const task = project.tasks.find((t) => t.id === taskId)!;
  function send() {
    const [mentioned] = mentions(note, project.members);
    const t: Thread = {
      id: crypto.randomUUID(),
      kind: 'Consulta',
      owner: mentioned?.name || task.owner || 'Supervisión web',
      due: task.due,
      taskId,
      reportId: report?.id,
      fileIndex: file === '' ? undefined : Number(file),
      events: [
        {
          action: 'Abrir',
          author: member?.name ?? 'Supervisión web',
          date: new Date().toISOString(),
          note: note.trim(),
        },
      ],
    };
    update({ ...project, threads: [t, ...(project.threads ?? [])] });
    set('');
  }
  return (
    <details className="space-y-3 text-sm">
      <summary className="cursor-pointer">Conversación · {matches.length}</summary>
      {member?.role !== 'reader' && (
        <div className="flex flex-wrap gap-2">
          {!!report?.files.length && (
            <select
              aria-label="Evidencia de la conversación"
              className={input}
              value={file}
              onChange={(e) => pick(e.target.value)}
            >
              <option value="">Todo el reporte</option>
              {report.files.map((f, i) => (
                <option key={i} value={i}>
                  {i + 1} · {f.name}
                </option>
              ))}
            </select>
          )}
          <input
            className={input + ' grow'}
            aria-label="Comentario"
            placeholder="Escribe un comentario o menciona a @alguien"
            value={note}
            onChange={(e) => set(e.target.value)}
          />
          <Mention members={project.members} note={note} set={set} />
          <Button size="sm" disabled={!note.trim()} onClick={send}>
            Publicar
          </Button>
        </div>
      )}
      {matches.map((t) => (
        <Discussion key={t.id} thread={t} {...props} />
      ))}
    </details>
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
    Acuerdo: 'Compromiso verificable',
    'No conformidad': 'Desviación y criterio de corrección',
    'Solicitud de información': 'Información necesaria',
    Aprobación: 'Objeto de la aprobación',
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
              {project.members
                ?.filter((m) => !m.suspended)
                .map((m) => (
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
            <Mention members={project.members} note={note} set={set} />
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
function needsAttention(r: FieldReport) {
  return r.mode === 'Incidencia' ? open(r) : r.reviews?.[0]?.status !== 'Aprobado';
}
function searchTerm(text: string) {
  return text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}
function queueDetail(r: FieldReport) {
  return r.mode === 'Incidencia'
    ? reviewState(r)
    : (r.reviews?.[0]?.status ?? 'Pendiente de revisión');
}
function matchesReport(r: FieldReport, term: string) {
  return (
    !term ||
    searchTerm([r.title, r.note, r.authorName, queueDetail(r), measure(r)].join(' ')).includes(term)
  );
}
function priorityOrder(active: Thread[], members?: Member[], member?: Member) {
  const directed = member ? active.filter((t) => addressed(t, members, member.name)) : [];
  const priority = new Set(directed);
  const ordered = directed.length
    ? [...directed, ...active.filter((t) => !priority.has(t))]
    : active;
  return { directed, priority, ordered };
}
function matchesLabel(count: number, mode: string, term: string) {
  return mode === 'mentions' && !count && !term
    ? 'No tienes menciones pendientes.'
    : count + ' coincidencias';
}
export function Inbox({ project: p, member, update }: Access) {
  const [query, set] = useState('');
  const [mode, filter] = useState('');
  const term = searchTerm(query);
  const pending = p.reports.filter(needsAttention);
  const active = p.threads?.filter((t) => !closed(t)) ?? [];
  const list = pending.filter((r) => (!mode || r.mode === mode) && matchesReport(r, term));
  const { directed, priority, ordered } = priorityOrder(active, p.members, member);
  const titles = new Map(p.tasks.map((t) => [t.id, t.title]));
  const controls = (mode === 'mentions' ? directed : ordered).filter(
    (t) =>
      (!mode || mode === 'control' || mode === 'mentions') &&
      searchTerm(
        [titles.get(t.taskId), t.kind, t.owner, ...t.events.map((e) => e.note)].join(' '),
      ).includes(term),
  );
  const key = JSON.stringify([mode, term]);
  const reports = usePage(list, 'Reportes pendientes', key);
  const threads = usePage(controls, 'Controles pendientes', key);
  const total = active.length + pending.length;
  return (
    <>
      <h2 className="font-semibold">Controles y reportes por atender · {total}</h2>
      {total > 0 && (
        <div className="flex flex-wrap gap-2">
          <input
            className="min-w-0 grow rounded-control border border-line bg-canvas p-2 text-sm"
            type="search"
            aria-label="Buscar entre pendientes"
            placeholder="Actividad, persona o nota"
            value={query}
            onChange={(e) => set(e.target.value)}
          />
          <select
            className="rounded-control border border-line bg-canvas p-2 text-sm"
            aria-label="Tipo de pendiente"
            value={mode}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">Todos los tipos</option>
            <option value="Incidencia">Incidencias</option>
            <option value="control">Controles</option>
            {member && <option value="mentions">Mis menciones · {directed.length}</option>}
            <option value="Avance">Avances</option>
            <option value="Evidencia">Evidencias</option>
          </select>
        </div>
      )}
      {(mode || term) && (
        <p className="text-sm text-muted" role="status">
          {matchesLabel(controls.length + list.length, mode, term)}
        </p>
      )}
      {threads.controls}
      {threads.items.map((t) => (
        <div className="space-y-2" key={t.id}>
          {priority.has(t) && <p className="text-sm font-semibold text-primary">Te mencionaron</p>}
          <Link href={review + '#' + t.id} className="font-medium underline">
            {t.kind + ' · ' + t.events[0]!.note}
          </Link>
          <Discussion project={p} member={member} thread={t} update={update} />
        </div>
      ))}
      {reports.controls}
      {reports.items.map((r) => (
        <Link key={r.id} href={review + '#' + r.id} className={line + ' hover:bg-raised'}>
          <span className="min-w-0 grow basis-48">
            <span className="block font-medium">{r.title + ' · ' + measure(r)}</span>
            <span className="block truncate text-sm text-muted">
              {[displayDate(r.date), r.authorName, r.note].filter(Boolean).join(' · ')}
            </span>
          </span>
          <span className="text-sm text-muted">{queueDetail(r)}</span>
        </Link>
      ))}
    </>
  );
}
export function Overview({ project: p }: ProgramProps) {
  const page = usePage(p.tasks, 'Páginas de avance');
  const today = new Date().toLocaleDateString('sv-SE');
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
      <Brief project={p} />
      <h2 className="font-semibold">Avance por actividad</h2>
      {page.controls}
      {page.items.map((t) => (
        <div className={line} key={t.id}>
          <DigestRow project={p} task={t} today={today} />
          {p.reports
            .filter((r) => r.taskId === t.id)
            .map((r) => (
              <Link className="work-reference" key={r.id} href={'/evidencia#' + r.id}>
                {measure(r)} · {reviewState(r)}
              </Link>
            ))}
        </div>
      ))}
    </>
  );
}
