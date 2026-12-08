import { io } from 'next/cache';
import { getDatabase } from '@/shared/lib/database';
import type { ProgramRevision } from '../model/program';
import { selectLatestRevision } from './program-repository';

/** The project's latest program revision, read from the local database on every request. */
export async function getProgram(projectId: string): Promise<ProgramRevision | null> {
  // node:sqlite reads synchronously: io() keeps the read out of the prerendered shell.
  await io();
  return selectLatestRevision(getDatabase(), projectId);
}
