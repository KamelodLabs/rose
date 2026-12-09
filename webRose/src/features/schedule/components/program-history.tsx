'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/shared/lib/cn';
import { baselineOf } from '../model/lifecycle';
import type { ProgramCheck, RevisionStatus, RevisionSummary } from '../model/program';
import { formatStamp } from '../model/program-format';

const STATUS_LABELS: Record<RevisionStatus, string> = {
  borrador: 'Borrador',
  vigente: 'Vigente',
  anterior: 'Anterior',
};

const CHECK_LABELS: Record<ProgramCheck['periodSums'], string> = {
  match: 'Cuadra con las sumas del archivo',
  mismatch: 'No cuadra con las sumas del archivo',
  absent: 'El archivo no trae sumas para comprobar',
};

type ProgramHistoryProps = {
  programId: string;
  revisions: RevisionSummary[];
  /** The number of the revision in view. */
  inView: number;
};

/**
 * The program's revisions, newest first (DEC-027): where each stands, when it was uploaded or put
 * in force, its file, why it replaced the one before, and whether it matched its file's sums. The
 * first one in force is the program original. Each opens with `?revision=`.
 */
export function ProgramHistory({ programId, revisions, inView }: ProgramHistoryProps) {
  const pathname = usePathname();
  const baseline = baselineOf(revisions);
  return (
    <details className="border-t border-line px-4 py-3">
      <summary className="cursor-pointer text-xs font-medium text-muted hover:text-ink">
        Historial de revisiones ({revisions.length})
      </summary>
      <ol aria-label="Revisiones del programa" className="mt-3 space-y-0.5">
        {revisions.map((revision) => (
          <li key={revision.revision}>
            <Link
              href={`${pathname}?programa=${programId}&revision=${revision.revision}`}
              aria-current={revision.revision === inView ? 'page' : undefined}
              className={cn(
                'flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded-control px-2 py-1.5 text-xs text-muted transition-colors duration-150 hover:bg-raised focus-visible:outline-2 focus-visible:outline-focus',
                revision.revision === inView && 'bg-raised',
              )}
            >
              <span className="font-medium text-ink">Revisión {revision.revision}</span>
              <span className={revision.status === 'vigente' ? 'text-info' : undefined}>
                {STATUS_LABELS[revision.status]}
                {revision === baseline ? ' · programa original' : ''}
              </span>
              <span>
                {revision.activatedAt
                  ? `vigente desde ${formatStamp(revision.activatedAt)}`
                  : `subida ${formatStamp(revision.importedAt)}`}
              </span>
              <span>{revision.fileName}</span>
              <span>{CHECK_LABELS[revision.check.periodSums]}</span>
              {revision.reason ? (
                <span className="basis-full">Motivo: {revision.reason}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ol>
    </details>
  );
}
