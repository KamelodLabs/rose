'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useProgramNote } from '../components/program-notes';
import type { ChangeOp, ChangeState } from '../model/change-state';
import { draftOf, type LifecycleAction } from '../model/lifecycle';
import type { ProgramSummary, RevisionSummary } from '../model/program';
import type { FlowTarget, SavedUpload } from './use-upload-flow';

/** What the card knows of the obra's programs, without the revision's activities. */
export type ProgramHead = {
  programs: ProgramSummary[];
  currentId: string | null;
  revisions: RevisionSummary[];
  inView: RevisionSummary | null;
};

type Mode =
  | { kind: 'view' }
  | { kind: 'flow'; target: 'program' | 'revision' }
  | { kind: 'panel'; op: ChangeOp };

const VIEW: Mode = { kind: 'view' };

const activatedNote = (revision: number) =>
  `Revisión ${revision} activada: desde ahora el avance se mide contra ella.`;

const DONE_NOTES: Record<Exclude<ChangeOp, 'activate'>, string> = {
  discard: 'Borrador descartado.',
  delete: 'Programa eliminado.',
  close: 'Programa cerrado.',
};

function savedNote(saved: SavedUpload): string {
  return saved.activated
    ? activatedNote(saved.revision)
    : `Revisión ${saved.revision} guardada como borrador.`;
}

/** What a change says it did; an activation, of the draft in view. */
function changeNote(op: ChangeOp, inView: RevisionSummary | null): string {
  return op === 'activate' ? activatedNote(inView?.revision ?? 0) : DONE_NOTES[op];
}

/** The upload that is open, if any: the obra without programs always has its first one open. */
function flowTargetOf(
  mode: Mode,
  current: ProgramSummary | null,
  revisions: RevisionSummary[],
): FlowTarget | null {
  if (!current) return { kind: 'program', first: true };
  if (mode.kind !== 'flow') return null;
  if (mode.target === 'program') return { kind: 'program', first: false };
  return {
    kind: 'revision',
    program: current,
    replacesDraft: draftOf(revisions)?.revision ?? null,
  };
}

/** Where the address stands (its program and revision), and the program in view. */
function placeOf(head: ProgramHead) {
  const current = head.programs.find((program) => program.id === head.currentId) ?? null;
  return {
    at: `${head.currentId ?? ''}:${head.inView?.revision ?? 0}`,
    current,
    shown: current && head.inView ? { program: current, inView: head.inView } : null,
  };
}

/**
 * What is open over the revision in view, and what was just done. What was opened over another
 * revision (the address changed since) no longer applies. After a save or a change the address
 * drops any revision, so the program shows the one it measures against, and a line says what
 * happened (see ProgramNotes).
 */
export function useProgramWorkspace(head: ProgramHead) {
  const router = useRouter();
  const pathname = usePathname();
  const { at, current, shown } = placeOf(head);
  const [opened, setOpened] = useState<{ mode: Mode; at: string }>({ mode: VIEW, at });
  const { note, say } = useProgramNote();
  const mode = opened.at === at ? opened.mode : VIEW;

  function open(next: Mode) {
    say(null);
    setOpened({ mode: next, at });
  }

  function done(text: string) {
    setOpened({ mode: VIEW, at });
    say(text);
  }

  function show(programId: string | null) {
    router.replace(programId ? `${pathname}?programa=${programId}` : pathname, { scroll: false });
  }

  const onCancel = () => setOpened({ mode: VIEW, at });
  return {
    mode,
    note,
    /** The program and the revision in view, once there is one. */
    shown,
    target: flowTargetOf(mode, current, head.revisions),
    /** Leaving the upload: not for the obra's first program, which has nothing to go back to. */
    onLeave: current ? onCancel : null,
    onNew: () => open({ kind: 'flow', target: 'program' }),
    onAction: (action: LifecycleAction) =>
      open(
        action === 'upload' ? { kind: 'flow', target: 'revision' } : { kind: 'panel', op: action },
      ),
    onCancel,
    onSaved: (saved: SavedUpload) => {
      done(savedNote(saved));
      show(saved.programId);
    },
    onChanged: (change: Extract<ChangeState, { status: 'done' }>) => {
      done(changeNote(change.op, head.inView));
      if (change.op !== 'close') show(change.programId);
    },
  };
}
