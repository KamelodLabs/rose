import { io } from 'next/cache';
import { getDatabase } from '@/shared/lib/database';
import type { ProgramView } from '../model/program';
import { listPrograms, listRevisions, selectRevision } from './program-repository';

/** What the address asks for: `?programa=<id>&revision=<n>`. */
export type ProgramRequest = { program?: string; revision?: string };

function revisionNumber(value: string | undefined): number | null {
  return value !== undefined && /^\d{1,6}$/.test(value) ? Number(value) : null;
}

/**
 * The obra's programs and a revision of the one in view: the program asked for when it is one of
 * the obra's, otherwise the first open one; the revision asked for when it has one, otherwise the
 * one in force, otherwise its draft. Read from the local database on every request.
 */
export async function getProgramView(
  projectId: string,
  requested: ProgramRequest = {},
): Promise<ProgramView> {
  // node:sqlite reads synchronously: io() keeps the read out of the prerendered shell.
  await io();
  const database = getDatabase();
  const programs = listPrograms(database, projectId);
  const current =
    programs.find((program) => program.id === requested.program) ??
    programs.find((program) => program.state !== 'cerrado') ??
    programs[0];
  if (!current) return { programs, currentId: null, revisions: [], revision: null };
  const number = revisionNumber(requested.revision);
  return {
    programs,
    currentId: current.id,
    revisions: listRevisions(database, projectId, current.id),
    revision:
      (number === null ? null : selectRevision(database, projectId, current.id, number)) ??
      selectRevision(database, projectId, current.id),
  };
}
