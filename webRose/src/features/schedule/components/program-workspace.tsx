'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Icon } from '@/shared/ui/icon';
import { useProgramWorkspace, type ProgramHead } from '../hooks/use-program-workspace';
import type { ChangeAction } from '../model/change-state';
import type { ImportAction } from '../model/import-state';
import { draftOf } from '../model/lifecycle';
import type { RevisionSummary } from '../model/program';
import { formatStamp } from '../model/program-format';
import { ProgramBar } from './program-bar';
import { ProgramFlow } from './program-flow';
import { LifecyclePanel } from './program-lifecycle';

/** While the revision in force is in view, a pending draft is pointed out, with a link to it. */
function DraftNotice({
  programId,
  revisions,
}: {
  programId: string;
  revisions: RevisionSummary[];
}) {
  const pathname = usePathname();
  const draft = draftOf(revisions);
  if (!draft) return null;
  return (
    <p className="mx-4 mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-control border border-line bg-raised px-3 py-2 text-xs text-muted">
      <Icon name="info" size={14} className="shrink-0 text-info" />
      Hay un borrador pendiente: revisión {draft.revision}, subida {formatStamp(draft.importedAt)}
      <Link
        href={`${pathname}?programa=${programId}&revision=${draft.revision}`}
        className="font-medium text-info underline-offset-2 hover:underline"
      >
        Ver el borrador
      </Link>
    </p>
  );
}

type ProgramWorkspaceProps = {
  head: ProgramHead;
  upload: ImportAction;
  change: ChangeAction;
  today: string;
  status: ReactNode;
  tools: ReactNode;
  /** The revision in view drawn: legend, Gantt, history and table. */
  children: ReactNode;
};

/**
 * The card's working area: the bar, then either the revision in view or what is open over it, an
 * upload in three steps (DEC-028) or a life-cycle change (DEC-027). After either, it says what
 * happened and moves to the program to show.
 */
export function ProgramWorkspace({
  head,
  upload,
  change,
  today,
  status,
  tools,
  children,
}: ProgramWorkspaceProps) {
  const work = useProgramWorkspace(head);
  const { shown, mode, target } = work;
  return (
    <div>
      {shown ? (
        <ProgramBar
          programs={head.programs}
          current={shown.program}
          inView={shown.inView}
          revisions={head.revisions}
          status={status}
          tools={tools}
          busy={mode.kind !== 'view'}
          uploading={target !== null}
          onNew={work.onNew}
          onAction={work.onAction}
        />
      ) : null}
      <div aria-live="polite">
        {work.note ? (
          <p
            key={work.note}
            className="rise mx-4 mb-3 flex items-center gap-1.5 text-xs text-success"
          >
            <Icon name="circle-check" size={14} play />
            {work.note}
          </p>
        ) : null}
      </div>
      {shown && mode.kind === 'panel' ? (
        <LifecyclePanel
          op={mode.op}
          change={change}
          program={shown.program}
          inView={shown.inView}
          revisions={head.revisions}
          today={today}
          onDone={work.onChanged}
          onCancel={work.onCancel}
        />
      ) : null}
      {target ? (
        <ProgramFlow
          target={target}
          upload={upload}
          today={today}
          onCancel={work.onLeave}
          onSaved={work.onSaved}
        />
      ) : (
        <>
          {shown?.inView.status === 'vigente' ? (
            <DraftNotice programId={shown.program.id} revisions={head.revisions} />
          ) : null}
          {children}
        </>
      )}
    </div>
  );
}
