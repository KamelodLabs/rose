'use server';

import { refresh } from 'next/cache';
import { getDatabase } from '@/shared/lib/database';
import { previewOf, readProgramFile } from '../lib/program-import';
import { saveTargetOf, type ImportState, type SaveTarget } from '../model/import-state';
import { insertProgram, insertRevision, type ProgramUpload } from './program-repository';

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const PROJECT_ID = /^[a-z0-9-]{1,64}$/;

function failure(message: string): ImportState {
  return { status: 'error', message };
}

function startDate(value: FormDataEntryValue | null): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return Number.isNaN(Date.parse(`${value}T00:00:00Z`)) ? null : value;
}

/** Stores the upload where the form says: a new program of the obra, or a program's next revision. */
function save(projectId: string, target: SaveTarget, upload: ProgramUpload): ImportState {
  const database = getDatabase();
  const importedAt = new Date().toISOString();
  const saved = { status: 'saved', fileName: upload.fileName } as const;
  if (target.kind === 'program') {
    const programId = insertProgram(database, { projectId, name: target.name, upload }, importedAt);
    if (programId === null) return failure(`La obra ya tiene un programa «${target.name}».`);
    return { ...saved, revision: 1, programId };
  }
  const revision = insertRevision(
    database,
    { projectId, programId: target.programId, upload },
    importedAt,
  );
  if (revision === null) return failure('Ese programa no es de esta obra.');
  return { ...saved, revision, programId: target.programId };
}

/**
 * Reads an uploaded program (.xlsx) and returns what was read. With `intent=save` it also stores
 * it, as a new program of the obra (`programName`) or as the next revision of one of its programs
 * (`programId`), and refreshes the page. `projectId` is bound by the route.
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
  const target = saveTargetOf(formData);
  if (typeof target === 'string') return failure(target);
  const calendar = { ...read.program.calendar, startsOn: startDate(formData.get('startsOn')) };
  const state = save(projectId, target, {
    fileName: file.name,
    fileBytes: bytes,
    check: read.check,
    program: { ...read.program, calendar },
  });
  if (state.status === 'saved') refresh();
  return state;
}
