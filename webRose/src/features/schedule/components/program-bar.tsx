'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, type ReactNode } from 'react';
import { useDisclosure } from '@/shared/hooks/use-disclosure';
import { Badge, type BadgeTone } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { actionsFor, CLOSING_LABELS, neverInForce, type LifecycleAction } from '../model/lifecycle';
import type { ProgramSummary, RevisionSummary } from '../model/program';
import { formatStamp } from '../model/program-format';
import { ProgramPicker } from './program-picker';

function badgeOf(
  program: ProgramSummary,
  inView: RevisionSummary,
): { label: string; tone: BadgeTone } {
  if (program.closing)
    return { label: `Cerrado · ${CLOSING_LABELS[program.closing]}`, tone: 'neutral' };
  if (inView.status === 'vigente') return { label: 'Vigente', tone: 'info' };
  return { label: inView.status === 'borrador' ? 'Borrador' : 'Anterior', tone: 'neutral' };
}

/**
 * Since when: in force since it was put in force (the badge says "Vigente" while the program is
 * open, so the line does not), otherwise since it was uploaded.
 */
function whenOf(program: ProgramSummary, inView: RevisionSummary): string {
  if (inView.status !== 'vigente' || !inView.activatedAt)
    return `subida ${formatStamp(inView.importedAt)}`;
  return `${program.closing ? 'vigente ' : ''}desde ${formatStamp(inView.activatedAt)}`;
}

/**
 * The revision in view: where it stands, its number and since when, and a way back to the one in
 * force. Its file shows under the pointer and in the history.
 */
function RevisionLine({
  program,
  inView,
  revisions,
}: {
  program: ProgramSummary;
  inView: RevisionSummary;
  revisions: RevisionSummary[];
}) {
  const pathname = usePathname();
  const badge = badgeOf(program, inView);
  const awayFromInForce = inView.status !== 'vigente' && !neverInForce(revisions);
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
      <Badge tone={badge.tone} className="px-2 py-0.5 text-[11px]">
        {badge.label}
      </Badge>
      <span title={inView.fileName}>
        Revisión {inView.revision} · {whenOf(program, inView)}
      </span>
      {awayFromInForce ? (
        <Link
          href={`${pathname}?programa=${program.id}`}
          className="font-medium text-info underline-offset-2 hover:underline"
        >
          Ver la vigente
        </Link>
      ) : null}
    </p>
  );
}

const ACTION_LABELS: Record<LifecycleAction, string> = {
  upload: 'Subir nueva revisión',
  activate: 'Activar',
  discard: 'Descartar borrador',
  delete: 'Eliminar programa',
  close: 'Cerrar programa',
};

/** The actions the program seldom needs, behind a "more" button. */
function MoreActions({
  actions,
  disabled,
  onAction,
}: {
  actions: LifecycleAction[];
  disabled: boolean;
  onAction: (action: LifecycleAction) => void;
}) {
  const { open, setOpen, toggle, rootProps } = useDisclosure();
  const panelId = useId();
  return (
    <div {...rootProps} className="relative">
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Más acciones del programa"
        disabled={disabled}
        onClick={() => setOpen((shown) => !shown)}
        className="flex h-9 w-9 items-center justify-center rounded-control text-muted transition-colors duration-180 hover:bg-raised hover:text-ink focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-55"
      >
        <Icon name="ellipsis" size={18} />
      </button>
      {open ? (
        <div
          id={panelId}
          className="absolute right-0 top-full z-30 mt-1.5 w-56 rounded-container border border-line bg-raised p-1.5 shadow-raised"
        >
          {actions.map((action) => (
            <button
              key={action}
              type="button"
              onClick={() => {
                setOpen(false);
                onAction(action);
              }}
              className="flex w-full rounded-control px-2.5 py-2 text-left text-[13px] font-medium text-ink transition-colors duration-150 hover:bg-surface focus-visible:outline-2 focus-visible:outline-focus"
            >
              {action === 'upload' ? 'Cambiar el archivo' : ACTION_LABELS[action]}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

type ToolsProps = {
  current: ProgramSummary;
  inView: RevisionSummary;
  revisions: RevisionSummary[];
  /** What is said before the program's actions, such as when it ends. */
  status: ReactNode;
  /** While a change is open, its actions wait. */
  busy: boolean;
  onAction: (action: LifecycleAction) => void;
};

/** Status and what the revision in view allows (DEC-027): one action, the rest in "more". */
function BarTools({ current, inView, revisions, status, busy, onAction }: ToolsProps) {
  const actions = actionsFor(current, inView, revisions);
  const primary = actions.primary;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status}
      {primary ? (
        <Button
          icon={primary === 'upload' ? 'upload' : 'circle-check'}
          size="sm"
          variant={primary === 'upload' ? 'secondary' : 'primary'}
          disabled={busy}
          onClick={() => onAction(primary)}
        >
          {primary === 'activate' && !neverInForce(revisions)
            ? `Activar revisión ${inView.revision}`
            : ACTION_LABELS[primary]}
        </Button>
      ) : null}
      {actions.more.length > 0 ? (
        <MoreActions actions={actions.more} disabled={busy} onAction={onAction} />
      ) : null}
    </div>
  );
}

type ProgramBarProps = Omit<ToolsProps, 'current'> & {
  programs: ProgramSummary[];
  current: ProgramSummary;
  /** While an upload is open, only the picker stays: the revision in view is not what it is about. */
  uploading: boolean;
  onNew: () => void;
};

/**
 * The card's one row: the program picker over the revision line (stacked, so a long name never
 * pushes the actions onto a second line), then status and what the revision in view allows.
 * While a change is open its actions wait; while an upload is open, only the picker stays.
 */
export function ProgramBar({ programs, current, uploading, onNew, ...rest }: ProgramBarProps) {
  return (
    <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-col items-start gap-1">
        <ProgramPicker programs={programs} currentId={current.id} onNew={onNew} />
        {uploading ? null : (
          <RevisionLine program={current} inView={rest.inView} revisions={rest.revisions} />
        )}
      </div>
      {uploading ? null : <BarTools current={current} {...rest} />}
    </div>
  );
}
