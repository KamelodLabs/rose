import type { ClosingReason, ProgramSummary, RevisionSummary } from './program';

/** What can be done to a program and its revisions (DEC-027). */
export type LifecycleAction = 'upload' | 'activate' | 'discard' | 'delete' | 'close';

/** The program bar's actions: one button, and the rest behind "more". */
export type ProgramActions = { primary: LifecycleAction | null; more: LifecycleAction[] };

/** Whether none of the program's revisions was ever in force: only then can it be deleted. */
export function neverInForce(revisions: RevisionSummary[]): boolean {
  return revisions.every((revision) => revision.status === 'borrador');
}

export function inForceOf(revisions: RevisionSummary[]): RevisionSummary | null {
  return revisions.find((revision) => revision.status === 'vigente') ?? null;
}

export function draftOf(revisions: RevisionSummary[]): RevisionSummary | null {
  return revisions.find((revision) => revision.status === 'borrador') ?? null;
}

/** The program original, its baseline: the first of its revisions that was ever in force. */
export function baselineOf(revisions: RevisionSummary[]): RevisionSummary | null {
  return revisions.findLast((revision) => revision.status !== 'borrador') ?? null;
}

/**
 * What the bar offers for the revision in view. A closed program and an earlier revision offer
 * nothing. A draft is activated; it is discarded, or, in a program that was never in force, the
 * program is deleted or its file changed. The revision in force takes a new revision, and its
 * program closes once no draft is pending.
 */
export function actionsFor(
  program: ProgramSummary,
  inView: RevisionSummary,
  revisions: RevisionSummary[],
): ProgramActions {
  if (program.state === 'cerrado' || inView.status === 'anterior') {
    return { primary: null, more: [] };
  }
  if (inView.status === 'borrador') {
    return {
      primary: 'activate',
      more: neverInForce(revisions) ? ['upload', 'delete'] : ['discard'],
    };
  }
  return { primary: 'upload', more: draftOf(revisions) ? [] : ['close'] };
}

export const CLOSING_LABELS: Record<ClosingReason, string> = {
  concluido: 'concluido',
  'sin-efecto': 'sin efecto',
};

/** A closing reason from a form; `null` when it is not one. */
export function closingOf(value: FormDataEntryValue | null): ClosingReason | null {
  return value === 'concluido' || value === 'sin-efecto' ? value : null;
}
