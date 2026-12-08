import { io } from 'next/cache';
import { getDatabase } from '@/shared/lib/database';
import type { ProgramView } from '../model/program';
import { listPrograms, selectLatestRevision } from './program-repository';

/**
 * The obra's programs and the latest revision of the one in view: `requested` when it is one of the
 * obra's, otherwise the first the obra had. Read from the local database on every request.
 */
export async function getProgramView(projectId: string, requested?: string): Promise<ProgramView> {
  // node:sqlite reads synchronously: io() keeps the read out of the prerendered shell.
  await io();
  const database = getDatabase();
  const programs = listPrograms(database, projectId);
  const current = programs.find((program) => program.id === requested) ?? programs[0];
  return {
    programs,
    currentId: current?.id ?? null,
    revision: current ? selectLatestRevision(database, projectId, current.id) : null,
  };
}
