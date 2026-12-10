'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { useDisclosure } from '@/shared/hooks/use-disclosure';
import { cn } from '@/shared/lib/cn';
import { Icon } from '@/shared/ui/icon';
import type { ChooseAction, Project, SaveAction } from '../model/project';
import { ProjectForm } from './project-form';

type Mode = 'list' | 'new' | 'edit';

const ITEM =
  'flex w-full gap-3 rounded-control px-2.5 py-2 text-left text-[13px] font-medium text-ink transition-colors duration-150 hover:bg-surface focus-visible:outline-2 focus-visible:outline-focus';

/** One obra of the list: its building in Glacial when it is the one in view, its place under it. */
function ProjectRow({
  project,
  here,
  onPick,
}: {
  project: Project;
  here: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={here ? 'true' : undefined}
      onClick={onPick}
      className={cn(ITEM, 'items-start', here && 'bg-surface')}
    >
      <Icon
        name="facade"
        size={16}
        className={cn('mt-0.5 shrink-0', here ? 'text-info' : 'text-muted')}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{project.name}</span>
        {project.location ? (
          <span className="block truncate text-[11px] font-normal text-muted">
            {project.location}
          </span>
        ) : null}
      </span>
      {here ? <Icon name="circle-check" size={14} play className="mt-0.5 text-info" /> : null}
    </button>
  );
}

type ProjectListProps = {
  projects: Project[];
  currentId: string | null;
  onPick: (id: string) => void;
  onMode: (mode: Mode) => void;
};

/** The obras, then the two ways to change them: a new one, or the one in view edited. */
function ProjectList({ projects, currentId, onPick, onMode }: ProjectListProps) {
  return (
    <>
      <ul aria-label="Obras">
        {projects.map((project) => (
          <li key={project.id}>
            <ProjectRow
              project={project}
              here={project.id === currentId}
              onPick={() => onPick(project.id)}
            />
          </li>
        ))}
      </ul>
      <div className="mt-1 border-t border-line pt-1">
        <button type="button" onClick={() => onMode('new')} className={cn(ITEM, 'items-center')}>
          <Icon name="plus" size={16} className="shrink-0 text-muted" />
          Nueva obra
        </button>
        {currentId ? (
          <button type="button" onClick={() => onMode('edit')} className={cn(ITEM, 'items-center')}>
            <Icon name="pencil" size={16} className="shrink-0 text-muted" />
            Editar esta obra
          </button>
        ) : null}
      </div>
    </>
  );
}

/** The trigger's text: the obra in view, which rises in as it changes, or "Nueva obra". */
function TriggerLabel({ project }: { project: Project | null }) {
  if (!project) {
    return (
      <>
        <Icon name="plus" size={14} className="shrink-0 text-muted" />
        <span className="truncate">Nueva obra</span>
      </>
    );
  }
  return (
    <>
      <span className="sr-only">Obra en vista:</span>{' '}
      <span key={project.id} className="rise truncate">
        {project.name}
      </span>
    </>
  );
}

/** Choosing an obra: it shows at once, the server keeps it, and a program's address is dropped. */
function useChoice(projects: Project[], currentId: string | null, choose: ChooseAction) {
  const [picked, setPicked] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  const current = projects.find((project) => project.id === currentId) ?? null;
  const optimistic = pending ? projects.find((project) => project.id === picked) : undefined;

  function pick(id: string) {
    if (id === currentId) return;
    setPicked(id);
    // `?programa=` names a program of the obra left behind.
    startTransition(async () => {
      await choose(id);
      router.replace(pathname);
    });
  }

  return {
    current,
    shown: optimistic ?? current,
    pending,
    pick,
    leave: () => router.replace(pathname),
  };
}

type ProjectSwitcherProps = {
  projects: Project[];
  /** The obra in view; `null` while there is none. */
  currentId: string | null;
  choose: ChooseAction;
  save: SaveAction;
};

/**
 * The obra in view, as its name and a chevron at the start of the top bar: every module reads it,
 * and the Programa saves its programs under it. It opens the obras, each a press away from being
 * the one in view, then "Nueva obra" and "Editar esta obra", which turn the panel into their form.
 * With no obra yet it reads "Nueva obra" and opens on the form.
 */
export function ProjectSwitcher({ projects, currentId, choose, save }: ProjectSwitcherProps) {
  const { open, setOpen, toggle, rootProps } = useDisclosure();
  const [mode, setMode] = useState<Mode>('list');
  const { current, shown, pending, pick, leave } = useChoice(projects, currentId, choose);
  const panelId = useId();

  function onSaved() {
    setOpen(false);
    if (mode === 'new') leave();
  }

  return (
    <div {...rootProps} className="relative min-w-0">
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-busy={pending || undefined}
        onClick={() => {
          setMode(current ? 'list' : 'new');
          setOpen((isOpen) => !isOpen);
        }}
        className={cn(
          'inline-flex h-8 min-w-0 max-w-[11rem] items-center gap-1 rounded-full pl-2.5 pr-2 text-[13.5px] font-medium text-ink transition-[background-color,opacity] duration-200 hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:max-w-[16rem]',
          pending && 'opacity-60',
        )}
      >
        <TriggerLabel project={shown} />
        <Icon name="chevron-down" size={13} className="shrink-0 text-muted" />
      </button>
      {open ? (
        <div
          id={panelId}
          className="rise absolute left-0 top-full z-40 mt-1.5 w-[min(20rem,calc(100vw-2rem))] rounded-container border border-line bg-raised p-1.5 shadow-raised"
        >
          {mode === 'list' ? (
            <ProjectList
              projects={projects}
              currentId={currentId}
              onPick={(id) => {
                setOpen(false);
                pick(id);
              }}
              onMode={setMode}
            />
          ) : (
            <div className="p-1.5">
              <p className="mb-2.5 text-[13px] font-semibold text-ink">
                {mode === 'new' ? 'Nueva obra' : 'Editar obra'}
              </p>
              <ProjectForm
                key={mode}
                save={save}
                project={mode === 'edit' ? current : null}
                focus
                onSaved={onSaved}
                onCancel={current ? () => setMode('list') : () => setOpen(false)}
              />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
