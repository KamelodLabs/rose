'use server';

import { refresh } from 'next/cache';
import { headers } from 'next/headers';
import { getDatabase } from '@/shared/lib/database';
import { readExif } from '../lib/exif';
import { deviceLabel } from '../model/device';
import type { IssueFormState } from '../model/issue';
import { parseChange, parseReport, type SentPhoto } from '../model/report-form';
import {
  appendChange,
  insertReport,
  type Refusal,
  type Stored,
  type StoredPhoto,
} from './issue-repository';

const PROJECT_ID = /^[a-z0-9-]{1,64}$/;

/** What each refusal of the repository means to the person who asked. */
const REFUSALS: Record<Refusal, string> = {
  'not-found': 'Esa incidencia no es de esta obra.',
  'not-allowed': 'La incidencia ya cambió de estado: recarga la página para verla como está.',
  'not-its-photo': 'Esa foto no es de esta incidencia.',
};

const NO_OBRA: IssueFormState = { status: 'error', message: 'Elige una obra primero.' };

/** A photo as it is stored: its bytes, its small copy, and when and where its EXIF says. */
async function storedPhoto(photo: SentPhoto): Promise<StoredPhoto> {
  const bytes = new Uint8Array(await photo.file.arrayBuffer());
  const exif = readExif(bytes);
  return {
    name: photo.file.name.slice(0, 120) || 'foto',
    type: photo.file.type,
    bytes,
    mini: photo.mini ? new Uint8Array(await photo.mini.arrayBuffer()) : null,
    takenAt: exif.takenAt ?? photo.modifiedAt,
    takenWhere: exif.where,
  };
}

/** The device the request came from, as people say it, with the model the browser gave. */
async function deviceOf(model: string | null): Promise<string> {
  return deviceLabel((await headers()).get('user-agent'), model);
}

type Sent = { photos: SentPhoto[]; model: string | null };

/** What was sent, as it is stored: in the obra, from its device, at the server's time. */
async function received<T extends Sent>(projectId: string, sent: T) {
  const { photos, model, ...rest } = sent;
  return {
    ...rest,
    projectId,
    device: await deviceOf(model),
    receivedAt: new Date().toISOString(),
    photos: await Promise.all(photos.map(storedPhoto)),
  };
}

/** What the form hears back; once stored, the page refreshes with it. */
function answer(result: Stored | Refusal): IssueFormState {
  if (typeof result === 'string') return { status: 'error', message: REFUSALS[result] };
  refresh();
  return { status: 'saved', ...result };
}

/**
 * Reports an incidencia of the obra (`projectId`, bound by the route) from the form: its photos,
 * what happened, where, its kind and priority, and what else the form says; stamped with the
 * device, its clock and its place, and the server's clock.
 */
export async function reportIssue(
  projectId: string,
  _state: IssueFormState,
  data: FormData,
): Promise<IssueFormState> {
  if (!PROJECT_ID.test(projectId)) return NO_OBRA;
  const parsed = parseReport(data);
  if (!parsed.ok) return { status: 'error', message: parsed.message };
  return answer(insertReport(getDatabase(), await received(projectId, parsed.value)));
}

/**
 * Attends, closes (with a photo of how it was left) or reopens (saying why) an incidencia of the
 * obra, or leaves a note on it, adding the record to its history.
 */
export async function changeIssue(
  projectId: string,
  _state: IssueFormState,
  data: FormData,
): Promise<IssueFormState> {
  if (!PROJECT_ID.test(projectId)) return NO_OBRA;
  const parsed = parseChange(data);
  if (!parsed.ok) return { status: 'error', message: parsed.message };
  return answer(appendChange(getDatabase(), await received(projectId, parsed.value)));
}
