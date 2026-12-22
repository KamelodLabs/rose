'use client';
import { zoneName } from '@/shared/continuity/zones';
import { useAccess, EntryScreen, GuestBar } from './workspace-access';
import { useMemo, useState, type ReactNode, type FormEvent } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { PairedSurface } from './route-outlet';
import { AgentChat, DospNotch } from '@/features/assistant';
import type { Member } from '@/shared/continuity/coordination';
import { Workday, useProjects, FindWork, ProjectPicker } from '@/features/continuity';
import type { readLinkedPlan } from '@/features/schedule';
import type { SharedProject } from '@/shared/continuity/project';
import { AppShell } from '@/shared/ui/app-shell';
import { AgentOrb } from '@/shared/ui/agent-orb';
import { Button } from '@/shared/ui/button';
import Link from 'next/link';
import { displayDate, measure, latest, measured } from '@/shared/continuity/display';
import { SharedSession, Scope, useScope } from './shared-session';

function answers(p: SharedProject) {
  const last = latest(p.reports.filter(measured));
  const blocked = p.tasks.filter((t) => t.blocked);
  const reminders = p.reminders?.filter((r) => !r.done && !r.suspended) ?? [];
  const report = last
    ? last.title + ' · ' + measure(last) + ' · ' + last.note
    : 'Aún no hay reportes.';
  return [
    {
      prompt: '¿Cuál es el último avance?',
      label: 'Último avance',
      keywords: ['avance', 'resumen', 'reporte'],
      text: p.name + ' · ' + report,
      link: {
        href: last ? '/evidencia#' + last.id : '/campo',
        label: last ? 'Revisar reporte' : 'Registrar avance',
      },
    },
    {
      prompt: '¿Quién está a cargo?',
      label: 'Responsables',
      keywords: ['responsable', 'cargo', 'plan', 'tarea'],
      text: p.tasks.map((t) => t.title + ' · ' + (t.owner || 'Sin responsable')).join('\n'),
      link: { href: '/programa', label: 'Revisar programa' },
    },
    {
      prompt: '¿Qué bloqueos hay?',
      label: 'Bloqueos',
      keywords: ['bloque', 'riesgo'],
      text: blocked.map((t) => t.title).join(', ') || 'Sin bloqueos en ' + p.name,
      link: { href: '/programa', label: 'Revisar actividades' },
    },
    {
      prompt: '¿Qué recordatorios hay?',
      label: 'Recordatorios',
      keywords: ['recordatorio', 'alerta', 'pendiente'],
      text:
        reminders
          .map((r) =>
            [r.date, r.time, r.timeZone && zoneName(r.timeZone), r.body]
              .filter(Boolean)
              .join(' · '),
          )
          .join('\n') || 'Sin recordatorios pendientes.',
      link: { href: '/alertas', label: 'Revisar alertas' },
    },
  ];
}

function canCapture(member?: Member) {
  return !member || member.role === 'field';
}
function Opening({ project, member }: { project: SharedProject; member?: Member }) {
  const scope = useScope();
  const task = project.tasks.find((t) => t.id === scope);
  const report = useMemo(
    () => latest(task ? project.reports.filter((r) => r.taskId === scope) : project.reports),
    [task, project.reports, scope],
  );
  const replies = useMemo(() => answers(project), [project]);
  const tasks = task ? [task] : project.tasks;
  const focus = [...tasks].sort(
    (a, b) =>
      Number(b.blocked) - Number(a.blocked) ||
      Number(!!a.done) - Number(!!b.done) ||
      (a.due || '9999').localeCompare(b.due || '9999'),
  );
  return (
    <div className="daily paired-home">
      <div className="daily-main">
        <Scope project={project} />
        <AgentChat
          key={project.id}
          greeting="Dosp"
          intro=""
          replies={replies}
          opening={
            <>
              <h1>{task?.title ?? project.name}</h1>
              {report ? (
                <Link href={'/evidencia#' + report.id} className="daily-deck report-source">
                  <strong>
                    {report.title} · {measure(report)}
                  </strong>
                  <span className="line-clamp-2">{report.note}</span>
                  <span className="source-link">{displayDate(report.date)} · Ver fuente →</span>
                </Link>
              ) : (
                <p className="daily-deck">
                  Sin reportes todavía. Consulta responsables, fechas y bloqueos del programa.
                </p>
              )}
            </>
          }
        />
      </div>
      <aside className="daily-side">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Frentes de obra</h2>
          <Link href="/programa" className="source-link">
            Programa →
          </Link>
        </div>
        {focus.slice(0, 6).map((t) => (
          <div key={t.id} className="front">
            <Link href={'/programa#' + t.id} className="font-semibold">
              {t.title}
            </Link>
            <span className="text-sm text-muted">
              {t.owner || 'Sin responsable'} · {displayDate(t.due)}
            </span>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-sm">
                {t.blocked ? 'Bloqueada' : t.done ? 'Terminada' : 'En curso'}
              </span>
              <Link
                className="source-link"
                href={!canCapture(member) || t.done ? '/programa#' + t.id : '/campo?tarea=' + t.id}
              >
                {!canCapture(member) || t.done ? 'Ver actividad' : 'Registrar avance'} →
              </Link>
            </div>
          </div>
        ))}
        {focus.length > 6 && (
          <Link className="source-link" href="/programa">
            Todas las actividades ({focus.length}) →
          </Link>
        )}
      </aside>
    </div>
  );
}
function NewProject({ create, paired }: { paired: boolean; create: (p: SharedProject) => void }) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get('name')).trim();
    const title = String(data.get('activity')).trim() || 'General de obra';
    if (!name) {
      const input = e.currentTarget.querySelector('input');
      input?.setCustomValidity('Escribe el nombre de la obra.');
      input?.reportValidity();
      return;
    }
    create({
      id: crypto.randomUUID(),
      name,
      tasks: [{ id: crypto.randomUUID(), title, due: '', blocked: false }],
      reports: [],
      documents: [],
      reminders: [],
    });
  }
  return (
    <form onSubmit={submit} className="mx-auto grid max-w-lg gap-4 px-6 py-14">
      <div className="flex items-center gap-3">
        <AgentOrb size={56} label="" />
        <h1 className="text-2xl font-semibold">Nueva obra</h1>
      </div>
      <p className="text-sm text-muted">
        Empieza con un nombre. Dosp podrá consultar tus avances y mostrarte el reporte de origen.
      </p>
      <label className="grid gap-2 text-sm">
        Nombre de la obra
        <input
          required
          name="name"
          onInput={(e) => e.currentTarget.setCustomValidity('')}
          placeholder="Ej. Torre Norte"
          className="rounded-control border border-line p-3"
        />
      </label>
      <label className="grid gap-2 text-sm">
        Primera actividad (opcional)
        <input
          name="activity"
          placeholder="Ej. Colado"
          className="rounded-control border border-line p-3"
        />
        <span className="text-muted">Si la dejas en blanco, se usará «General de obra».</span>
      </label>
      <Button type="submit">Crear obra</Button>
      <p className="text-sm text-muted">
        {paired
          ? 'Si ya creaste la obra en el móvil vinculado, aparecerá aquí al conectarse.'
          : 'Esta obra se guardará en este navegador.'}
      </p>
    </form>
  );
}
function withIds(current?: SharedProject) {
  return (
    current && {
      ...current,
      members: current.members?.map((m) => (m.id ? m : { ...m, id: 'legacy:' + m.name })),
    }
  );
}
function viewTarget(params: ReturnType<typeof useSearchParams>) {
  return {
    proposal: params.get('propuesta') ?? undefined,
    taskId: params.get('tarea') ?? undefined,
  };
}
function useView(projects: { project: SharedProject }[], active: string) {
  const path = usePathname();
  const params = useSearchParams();
  const section = params.get('vista') ?? path.slice(1);
  const current = projects.find((s) => s.project.id === active)?.project ?? projects[0]?.project;
  const project = active === 'new' ? undefined : withIds(current);
  return {
    section,
    ...viewTarget(params),
    project,
    choice: active || project?.id || 'new',
  };
}
function activeMember(project: SharedProject | undefined, actors: Record<string, string>) {
  const member = project?.members?.find((m) => m.name === actors[project.id]);
  return member?.suspended ? { ...member, role: 'reader' as const } : member;
}
function sessionKey(project: SharedProject | undefined, section: string, member?: Member) {
  return [project?.id, section, member?.name].join(':');
}
function WorkspaceTools({ project, status }: { project?: SharedProject; status: string }) {
  return (
    <div className="flex items-center gap-2">
      {project && <FindWork key={project.id} project={project} />}
      <span role="status" className="max-w-24 text-xs text-muted">
        {status}
      </span>
    </div>
  );
}
type ConnectedProps = {
  children: ReactNode;
  localShell: ReactNode;
  paired: boolean;
  readPlan: typeof readLinkedPlan;
};
export function Connected(props: ConnectedProps) {
  const { paired, children } = props;
  const source = useProjects(paired);
  const { ready, projects } = source;
  const access = useAccess(projects);
  if (!ready)
    return (
      <PairedSurface.Provider
        value={
          <p role="status" className="p-6 text-muted">
            Abriendo tus obras…
          </p>
        }
      >
        {children}
      </PairedSurface.Provider>
    );
  if (access.closed)
    return (
      <PairedSurface.Provider value={<EntryScreen projects={projects} access={access} />}>
        {children}
      </PairedSurface.Provider>
    );

  return (
    <OpenWorkspace
      key={JSON.stringify(access.guest) ?? 'personal'}
      {...props}
      source={source}
      access={access}
    />
  );
}
function ChangedActivities({ project, copy }: { project: SharedProject; copy: SharedProject }) {
  const current = new Map(project.tasks.map((t) => [t.id, t]));
  const changes = copy.tasks.filter((t) => {
    const row = current.get(t.id);
    return !row || row.title !== t.title || row.due !== t.due || row.owner !== t.owner;
  });
  return (
    <ul>
      {changes.slice(0, 4).map((t) => (
        <li key={t.id}>
          {t.title} · {t.owner || 'Sin responsable'} · {displayDate(t.due)}
        </li>
      ))}
    </ul>
  );
}

function TabRecovery({
  project,
  source,
  paired,
  restricted,
}: {
  project?: SharedProject | null;
  source: ReturnType<typeof useProjects>;
  paired: boolean;
  restricted: boolean;
}) {
  const [created, setCreated] = useState(false);
  if (restricted || !project) return null;
  if (created)
    return (
      <div role="status" className="mx-4 flex flex-wrap items-center gap-2 text-sm">
        Copia disponible en Mis obras. La obra original sigue abierta.
        <Button variant="ghost" onClick={() => setCreated(false)}>
          Entendido
        </Button>
      </div>
    );
  const entries = source.recoveries?.filter((r) => r.project.id === project.id);
  if (!entries?.length) return null;
  return (
    <details className="mx-4 my-3 rounded-control border border-line bg-canvas p-3 text-sm">
      <summary className="cursor-pointer font-medium">
        Cambios de otra pestaña · {entries.length}
      </summary>
      <p className="my-2">
        Guardamos otra versión de esta obra en el navegador. Puedes crear una copia sin sustituir la
        obra actual.
      </p>
      {entries.map((r) => (
        <div key={r.key} className="grid gap-2 border-t border-line py-3">
          <strong>
            {r.project.name} · {displayDate(r.date)}
          </strong>
          <p>
            {r.project.tasks.length} actividades · {r.project.reports.length} reportes ·{' '}
            {r.project.documents.length} documentos
          </p>
          <ChangedActivities project={project} copy={r.project} />
          <Button
            variant="secondary"
            className="justify-self-start"
            onClick={() => {
              source.restore(r.key);
              setCreated(true);
            }}
          >
            {paired ? 'Crear y compartir copia' : 'Crear copia en este navegador'}
          </Button>
        </div>
      ))}
    </details>
  );
}

function RejectedNotice({
  project,
  rejected,
}: {
  project?: { id: string } | null;
  rejected?: string[];
}) {
  if (!project || !rejected?.includes(project.id)) return null;
  return (
    <p role="alert" className="p-4">
      La obra no se pudo compartir. Los cambios siguen en este navegador. Revisa los datos y vuelve
      a guardar.
    </p>
  );
}

function OpenWorkspace({
  children,
  localShell,
  paired,
  readPlan,
  source,
  access,
}: ConnectedProps & {
  source: ReturnType<typeof useProjects>;
  access: ReturnType<typeof useAccess>;
}) {
  const { projects, update, status, conflict, preserveCopy } = source;
  const {
    local,
    setLocal,
    setActive,
    section,
    taskId,
    proposal,
    project,
    choice,
    member,
    selectActor,
  } = useWorkspaceSelection(projects, access);
  if (local)
    return (
      <>
        <Button
          variant="secondary"
          className="fixed bottom-20 right-4 z-50"
          onClick={() => setLocal(false)}
        >
          Volver a mis obras
        </Button>
        {localShell}
      </>
    );
  const choose = access.member ? (
    <GuestBar access={access} name={project!.name} />
  ) : (
    <ProjectPicker
      signOut={access.signOut}
      manage={update}
      restricted={!!member}
      active={choice}
      projects={projects}
      choose={(id) => {
        if (id === 'local') {
          setLocal(true);
          return;
        }
        const url = new URL(window.location.href);
        url.hash = '';
        url.searchParams.delete('tarea');
        url.searchParams.delete('propuesta');
        window.history.replaceState(null, '', url.pathname + url.search);
        sessionStorage.setItem('duspine-project', id);
        setActive(id);
      }}
    />
  );
  const creating = !project;
  return (
    <SharedSession
      key={JSON.stringify([sessionKey(project, section, member), proposal, taskId])}
      proposal={proposal}
      restricted={!!member}
      member={member?.name}
      project={project}
      update={update}
      taskId={taskId}
    >
      <AppShell
        projectSwitcher={choose}
        notifications={<WorkspaceTools project={project} status={status} />}
        agent={project ? <DospNotch key={project.id} replies={answers(project)} /> : null}
      >
        <TabRecovery
          key={choice}
          restricted={!!member}
          paired={paired}
          project={project}
          source={source}
        />
        <RejectedNotice project={project} rejected={source.rejected} />
        {conflict && (
          <div role="alert" className="p-4">
            Otra persona actualizó la obra.{' '}
            <Button variant="secondary" onClick={preserveCopy}>
              Conservar mi versión como copia y recuperar la compartida
            </Button>
          </div>
        )}
        <PairedSurface.Provider
          value={
            creating ? (
              <NewProject
                paired={paired}
                create={(p) => {
                  update(p);
                  sessionStorage.setItem('duspine-project', p.id);
                  setActive(p.id);
                }}
              />
            ) : (
              <Surface
                readPlan={readPlan}
                key={project.id + ':' + (member?.name ?? '')}
                project={project}
                member={member}
                switchTo={access.member ? undefined : (name) => selectActor(project.id, name)}
                update={(next) => {
                  if (member?.role !== 'reader') update(next);
                }}
                section={section}
                taskId={taskId}
              />
            )
          }
        >
          {children}
        </PairedSurface.Provider>
      </AppShell>
    </SharedSession>
  );
}
function Surface({
  readPlan,
  member,
  switchTo,
  project,
  section,
  update,
  taskId,
}: {
  project: SharedProject;
  section: string;
  member?: Member;
  readPlan: typeof readLinkedPlan;
  switchTo?: (name: string) => void;
  update: (p: SharedProject) => void;
  taskId?: string;
}) {
  if (!section || section === 'asistente') return <Opening project={project} member={member} />;
  return (
    <Workday
      member={member}
      switchTo={switchTo}
      project={project}
      update={update}
      section={section}
      taskId={taskId}
      readPlan={readPlan}
    />
  );
}

function useWorkspaceSelection(
  projects: ReturnType<typeof useProjects>['projects'],
  access: ReturnType<typeof useAccess>,
) {
  const [active, setActive] = useState(() =>
    typeof window === 'undefined' ? '' : (sessionStorage.getItem('duspine-project') ?? ''),
  );
  const [local, setLocal] = useState(false);
  const { section, taskId, proposal, project, choice } = useView(
    projects,
    access.guest?.project ?? active,
  );
  const [actors, setActors] = useState<Record<string, string>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      return JSON.parse(localStorage.getItem('duspine.profiles') || '{}') ?? {};
    } catch {
      return {};
    }
  });
  function selectActor(projectId: string, name: string) {
    const next = { ...actors, [projectId]: name };
    setActors(next);
    localStorage.setItem('duspine.profiles', JSON.stringify(next));
  }
  const member = access.member ?? activeMember(project, actors);

  return {
    local,
    setLocal,
    setActive,
    section,
    taskId,
    proposal,
    project,
    choice,
    member,
    selectActor,
  };
}
