'use server';

import { refresh } from 'next/cache';
import { getDatabase } from '@/shared/lib/database';
import { previewOf, readProgramFile } from '../lib/program-import';
import type { ImportState } from '../model/import-state';
import { insertRevision } from './program-repository';

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const PROJECT_ID = /^[a-z0-9-]{1,64}$/;

function failure(message: string): ImportState {
  return { status: 'error', message };
}

function startDate(value: FormDataEntryValue | null): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return Number.isNaN(Date.parse(`${value}T00:00:00Z`)) ? null : value;
}

/**
 * Reads an uploaded program (.xlsx) and returns what was read. With `intent=save` it also stores
 * it as the project's next revision and refreshes the page. `projectId` is bound by the route.
 */
export async function submitProgramFile(
  projectId: string,
  _previous: ImportState,
  formData: FormData,
): Promise<ImportState> {
  const file = formData.get('file');
  if (!PROJECT_ID.test(projectId)) return failure('No reconocemos la obra.');
  if (!(file instanceof File) || file.size === 0)
    return failure('Elige el archivo .xlsx del programa.');
  if (file.size > MAX_FILE_BYTES) return failure('El archivo pesa más de 8 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const read = readProgramFile(bytes);
  if (!read.ok) return failure(read.message);
  if (formData.get('intent') !== 'save')
    return { status: 'preview', preview: previewOf(file.name, read) };
  const calendar = { ...read.program.calendar, startsOn: startDate(formData.get('startsOn')) };
  const revision = insertRevision(
    getDatabase(),
    {
      projectId,
      fileName: file.name,
      fileBytes: bytes,
      check: read.check,
      program: { ...read.program, calendar },
    },
    new Date().toISOString(),
  );
  refresh();
  return { status: 'saved', revision, fileName: file.name };
}
