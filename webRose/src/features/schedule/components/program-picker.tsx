'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId } from 'react';
import { useDisclosure } from '@/shared/hooks/use-disclosure';
import { cn } from '@/shared/lib/cn';
import { Icon } from '@/shared/ui/icon';
import { CLOSING_LABELS } from '../model/lifecycle';
import type { ProgramSummary } from '../model/program';
import { formatStamp } from '../model/program-format';

type ProgramPickerProps = {
  programs: ProgramSummary[];
  currentId: string;
  /** Starts the upload of a new program for the obra. */
  onNew: () => void;
  disabled?: boolean;
};

/** Where a program stands, when it is not simply in force: a draft, or closed and why. */
function stateNote(program: ProgramSummary): string | null {
  if (program.state === 'borrador') return 'Borrador';
  return program.closing ? `Cerrado, ${CLOSING_LABELS[program.closing]}` : null;
}

function ProgramLink({
  program,
  here,
  onPick,
}: {
  program: ProgramSummary;
  here: boolean;
  onPick: () => void;
}) {
  const pathname = usePathname();
  const note = stateNote(program);
  return (
    <Link
      href={`${pathname}?programa=${program.id}`}
      aria-current={here ? 'page' : undefined}
      onClick={onPick}
      className={cn(
        'flex items-center gap-3 rounded-control px-2.5 py-2 transition-colors duration-150 hover:bg-surface focus-visible:outline-2 focus-visible:outline-focus',
        here && 'bg-surface',
      )}
    >
      <Icon name="gantt" size={16} className={cn('shrink-0', here ? 'text-info' : 'text-muted')} />
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block truncate text-[13px] font-medium',
            program.state === 'cerrado' ? 'text-muted' : 'text-ink',
          )}
        >
          {program.name}
        </span>
        <span className="block text-[11px] text-muted">
          Revisión {program.revision} · {formatStamp(program.importedAt)}
          {note ? ` · ${note}` : ''}
        </span>
      </span>
    </Link>
  );
}

/**
 * The program in view, as its name beside the Gantt glyph, opening the obra's programs: each a link
 * to it (`?programa=`) with its latest revision and, unless it is in force, where it stands; the
 * one in view lit in Glacial, closed ones last and dimmed, and "Nuevo programa" at the foot.
 */
export function ProgramPicker({
  programs,
  currentId,
  onNew,
  disabled = false,
}: ProgramPickerProps) {
  const { open, setOpen, toggle, rootProps } = useDisclosure();
  const panelId = useId();
  const current = programs.find((program) => program.id === currentId);

  return (
    <div {...rootProps} className="relative -ml-2 min-w-0">
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        disabled={disabled}
        onClick={() => setOpen((shown) => !shown)}
        className="inline-flex h-8 min-w-0 max-w-[18rem] items-center gap-2 rounded-full pl-2 pr-2.5 text-[13.5px] font-medium text-ink transition-colors duration-200 hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60"
      >
        <Icon name="gantt" size={16} className="shrink-0 text-muted" />
        <span className="sr-only">Programa en vista:</span>{' '}
        <span className="truncate">{current?.name}</span>
        <Icon name="chevron-down" size={13} className="shrink-0 text-muted" />
      </button>
      {open ? (
        <div
          id={panelId}
          className="absolute left-0 top-full z-30 mt-1.5 w-[min(20rem,calc(100vw-2rem))] rounded-container border border-line bg-raised p-1.5 shadow-raised"
        >
          <ul aria-label="Programas de la obra">
            {programs.map((program) => (
              <li key={program.id}>
                <ProgramLink
                  program={program}
                  here={program.id === currentId}
                  onPick={() => setOpen(false)}
                />
              </li>
            ))}
          </ul>
          <div className="mt-1 border-t border-line pt-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onNew();
              }}
              className="flex w-full items-center gap-3 rounded-control px-2.5 py-2 text-left text-[13px] font-medium text-ink transition-colors duration-150 hover:bg-surface focus-visible:outline-2 focus-visible:outline-focus"
            >
              <Icon name="plus" size={16} className="shrink-0 text-muted" />
              Nuevo programa
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
