import { io } from 'next/cache';
import { getDatabase } from '@/shared/lib/database';
import type { Issue } from '../model/issue';
import { listIssues, selectPhoto } from './issue-repository';

const PHOTO_ID = /^[0-9a-f-]{36}$/;

/** The obra's incidencias, read from the local database on every request. */
export async function getIssues(projectId: string): Promise<Issue[]> {
  // node:sqlite reads synchronously: io() keeps the read out of the prerendered shell.
  await io();
  return listIssues(getDatabase(), projectId);
}

/** A photo of the evidence, whole or its small copy, for the photo route; `null` if none. */
export async function getEvidencePhoto(
  id: string,
  variant: 'original' | 'mini',
): Promise<{ type: string; bytes: Uint8Array } | null> {
  await io();
  if (!PHOTO_ID.test(id)) return null;
  return selectPhoto(getDatabase(), id, variant);
}
