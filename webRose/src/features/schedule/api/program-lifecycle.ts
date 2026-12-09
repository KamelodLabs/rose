import type { DatabaseSync } from 'node:sqlite';
import { inTransaction } from '@/shared/lib/database';
import type { ClosingReason } from '../model/program';
import {
  activationRefusal,
  deleteRevisions,
  programRow,
  retireInForce,
  revisionWith,
  type Refusal,
  type Saved,
} from './program-repository';
import { ready } from './program-schema';

/**
 * The life cycle of the obra's programs (DEC-027), in the local SQLite database: a draft is put
 * in force or discarded; a program never in force is deleted; one that was in force is closed.
 */

type ProgramInput = { projectId: string; programId: string };

/** The program's rows and their revisions, with their activities. */
function deleteProgramRows(database: DatabaseSync, key: number) {
  deleteRevisions(database, 'program_id = ?', key);
  database.prepare('DELETE FROM schedule_programs WHERE id = ?').run(key);
}

/**
 * Puts the program's draft in force: it needs a start date (`startsOn`, else its own) and, over a
 * revision in force, a reason; the one in force becomes an earlier revision.
 */
export function activateDraft(
  database: DatabaseSync,
  input: ProgramInput & { startsOn: string | null; reason: string | null },
  activatedAt: string,
): Saved | Refusal {
  return inTransaction(ready(database), () => {
    const program = programRow(database, input.projectId, input.programId);
    if (!program) return 'not-found';
    if (program.closed) return 'closed';
    const draft = revisionWith(database, program.key, 'borrador');
    if (!draft) return 'no-draft';
    const startsOn = input.startsOn ?? draft.startsOn;
    const replacing = revisionWith(database, program.key, 'vigente') !== null;
    const refusal = activationRefusal(startsOn, replacing, input.reason);
    if (refusal) return refusal;
    retireInForce(database, program.key);
    database
      .prepare(
        `UPDATE schedule_program_revisions
         SET status = 'vigente', starts_on = ?, activated_at = ?, reason = ? WHERE id = ?`,
      )
      .run(startsOn, activatedAt, replacing ? input.reason : null, draft.id);
    return { programId: input.programId, revision: draft.revision, status: 'vigente' };
  });
}

/**
 * Discards the program's draft, with its file. A program that had nothing but the draft goes with
 * it: it was never in force.
 */
export function discardDraft(
  database: DatabaseSync,
  input: ProgramInput,
): { programDeleted: boolean } | Refusal {
  return inTransaction(ready(database), () => {
    const program = programRow(database, input.projectId, input.programId);
    if (!program) return 'not-found';
    const draft = revisionWith(database, program.key, 'borrador');
    if (!draft) return 'no-draft';
    deleteRevisions(database, 'id = ?', draft.id);
    const left = database
      .prepare('SELECT COUNT(*) AS count FROM schedule_program_revisions WHERE program_id = ?')
      .get(program.key);
    if (Number(left?.count ?? 0) > 0) return { programDeleted: false };
    deleteProgramRows(database, program.key);
    return { programDeleted: true };
  });
}

/** Deletes a program that was never in force, with its revisions and files. */
export function deleteProgram(database: DatabaseSync, input: ProgramInput): true | Refusal {
  return inTransaction(ready(database), () => {
    const program = programRow(database, input.projectId, input.programId);
    if (!program) return 'not-found';
    const used = database
      .prepare(
        "SELECT 1 FROM schedule_program_revisions WHERE program_id = ? AND status <> 'borrador'",
      )
      .get(program.key);
    if (used) return 'was-in-force';
    deleteProgramRows(database, program.key);
    return true;
  });
}

/**
 * Closes a program that is in force, as done (`concluido`) or no longer applying (`sin-efecto`).
 * It keeps its revisions and is read only from then on; a pending draft must go first.
 */
export function closeProgram(
  database: DatabaseSync,
  input: ProgramInput & { closing: ClosingReason },
  closedAt: string,
): true | Refusal {
  return inTransaction(ready(database), () => {
    const program = programRow(database, input.projectId, input.programId);
    if (!program) return 'not-found';
    if (program.closed) return 'closed';
    if (!revisionWith(database, program.key, 'vigente')) return 'not-in-force';
    if (revisionWith(database, program.key, 'borrador')) return 'has-draft';
    database
      .prepare('UPDATE schedule_programs SET closed_at = ?, closed_reason = ? WHERE id = ?')
      .run(closedAt, input.closing, program.key);
    return true;
  });
}
