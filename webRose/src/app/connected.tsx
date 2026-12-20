'use client';
import { useState, type ReactNode, type FormEvent } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { AgentChat, DospNotch } from '@/features/assistant';
import type { Member } from '@/shared/continuity/coordination';
import { Workday, useProjects } from '@/features/continuity';
import { readLinkedPlan } from './read-linked-plan';
import type { SharedProject } from '@/shared/continuity/project';
import { AppShell } from '@/shared/ui/app-shell';
import { Button } from '@/shared/ui/button';
import Link from 'next/link';
import { SharedSession, Scope, useScope } from './shared-session';

function answers(p: SharedProject) {
  const last = p.reports[0];
  const blocked = p.tasks.filter((t) => t.blocked);
  const reminders = p.reminders?.filter((r) => !r.done) ?? [];
  const report = last
    ? last.title + ' · ' + last.quantity + ' ' + last.unit + ' · ' + last.note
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
        reminders.map((r) => r.date + ' · ' + r.body).join('\n') || 'Sin recordatorios pendientes.',
      link: { href: '/alertas', label: 'Revisar alertas' },
    },
  ];
}

function Opening({ project }: { project: SharedProject }) {
  const scope = useScope();
  const task = project.tasks.find((t) => t.id === scope);
  const replies = answers(
    task
      ? {
          ...project,
          name: task.title,
          tasks: [task],
          reports: project.reports.filter((r) => r.taskId === scope),
        }
      : project,
  );
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <Scope project={project} />
      <AgentChat
        key={project.id}
        greeting="Dosp"
        intro=""
        replies={replies}
        opening={
          <>
            <h1 className="text-2xl font-semibold">{project.name}</h1>
            <p>{replies[0]!.text}</p>
          </>
        }
      />
      <div className="mx-auto mt-6 max-w-[46rem] space-y-3">
        <h2 className="font-semibold">Actividades</h2>
        {project.tasks.map((t) => (
          <div className="flex flex-wrap items-center gap-3 border-t border-line py-3" key={t.id}>
            <strong className="grow">{t.title}</strong>
            <span className="text-sm text-muted">
              {t.owner || 'Sin responsable'} · {t.blocked ? 'Bloqueada' : t.due || 'Sin fecha'}
            </span>
            <Link
              className="rounded-control border border-line px-3 py-2 text-sm hover:bg-raised"
              href={'/campo?tarea=' + t.id}
            >
              Registrar avance
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
function NewProject({ create }: { create: (p: SharedProject) => void }) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get('name')).trim();
    const title = String(data.get('activity')).trim() || 'General de obra';
    if (!name) return;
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
      <h1 className="text-2xl font-semibold">Nueva obra</h1>
      <p className="text-sm text-muted">
        Las obras de este espacio aparecen automáticamente al conectar el móvil.
      </p>
      <input
        required
        name="name"
        aria-label="Nombre de obra"
        placeholder="Nombre de obra"
        className="rounded-control border border-line p-3"
      />
      <input
        name="activity"
        aria-label="Primera actividad"
        placeholder="Primera actividad (opcional)"
        className="rounded-control border border-line p-3"
      />
      <Button type="submit">Crear obra</Button>
    </form>
  );
}
function useView(projects: { project: SharedProject }[], active: string) {
  const path = usePathname();
  const params = useSearchParams();
  const section = params.get('vista') ?? path.slice(1);
  const project = projects.find((s) => s.project.id === active)?.project ?? projects[0]?.project;
  return {
    section,
    taskId: params.get('tarea') ?? undefined,
    project,
    choice: active || project?.id || 'new',
  };
}
function activeMember(project: SharedProject | undefined, actors: Record<string, string>) {
  return project?.members?.find((m) => m.name === actors[project.id]);
}
export function Connected({ children }: { children: ReactNode }) {
  const { projects, update, status, conflict, preserveCopy, ready } = useProjects();
  const [active, setActive] = useState(() =>
    typeof window === 'undefined' ? '' : (sessionStorage.getItem('duspine-project') ?? ''),
  );
  const [local, setLocal] = useState(false);
  const { section, taskId, project, choice } = useView(projects, active);
  const [actors, setActors] = useState<Record<string, string>>({});
  const member = activeMember(project, actors);
  if (!ready)
    return (
      <p role="status" className="p-6 text-muted">
        Abriendo tus obras…
      </p>
    );
  if (local)
    return (
      <>
        <Button
          variant="secondary"
          className="fixed bottom-20 right-4 z-50"
          onClick={() => setLocal(false)}
        >
          Volver al espacio compartido
        </Button>
        {children}
      </>
    );
  const choose = (
    <select
      aria-label="Obra activa"
      className="max-w-48 truncate bg-canvas font-semibold"
      value={choice}
      onChange={(e) => {
        if (e.target.value === 'local') {
          setLocal(true);
          return;
        }
        sessionStorage.setItem('duspine-project', e.target.value);
        setActive(e.target.value);
      }}
    >
      {projects.map((s) => (
        <option key={s.project.id} value={s.project.id}>
          {s.project.name}
        </option>
      ))}
      <option value="new">Nueva obra</option>
      <option value="local">Obras locales anteriores</option>
    </select>
  );
  const creating = !project || active === 'new';
  return (
    <SharedSession restricted={!!member} project={project} update={update} taskId={taskId}>
      <AppShell
        projectSwitcher={choose}
        notifications={
          <span role="status" className="text-xs text-muted">
            {status}
          </span>
        }
        agent={
          project && !creating ? <DospNotch key={project.id} replies={answers(project)} /> : null
        }
      >
        {conflict && (
          <div role="alert" className="p-4">
            Otra persona actualizó la obra.{' '}
            <Button variant="secondary" onClick={preserveCopy}>
              Conservar mi versión como copia y recuperar la compartida
            </Button>
          </div>
        )}
        {creating ? (
          <NewProject
            create={(p) => {
              update(p);
              sessionStorage.setItem('duspine-project', p.id);
              setActive(p.id);
            }}
          />
        ) : (
          <Surface
            key={project.id + ':' + (member?.name ?? '')}
            project={project}
            member={member}
            switchTo={(name) => setActors({ ...actors, [project.id]: name })}
            update={(next) => {
              if (member?.role !== 'reader') update(next);
            }}
            section={section}
            taskId={taskId}
          />
        )}
      </AppShell>
    </SharedSession>
  );
}
function Surface({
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
  switchTo: (name: string) => void;
  update: (p: SharedProject) => void;
  taskId?: string;
}) {
  if (!section || section === 'asistente') return <Opening project={project} />;
  return (
    <Workday
      member={member}
      switchTo={switchTo}
      project={project}
      update={update}
      section={section}
      taskId={taskId}
      readPlan={readLinkedPlan}
    />
  );
}
