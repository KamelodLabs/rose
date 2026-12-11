'use server';

import type { DatabaseSync } from 'node:sqlite';
import { refresh } from 'next/cache';
import { getDatabase } from '@/shared/lib/database';
import { previewOf, readProgramFile, type ProgramFile } from '../lib/program-import';
import type { ChangeOp, ChangeState } from '../model/change-state';
import {
  reasonOf,
  saveTargetOf,
  type ImportPreview,
  type ImportState,
  type SaveTarget,
} from '../model/import-state';
import { closingOf } from '../model/lifecycle';
import type { WorkProgram } from '../model/program';
import { endDayOf, stretchProgram } from '../model/program-stretch';
import { activateDraft, closeProgram, deleteProgram, discardDraft } from './program-lifecycle';
import {
  insertProgram,
  insertRevision,
  selectRevision,
  type ProgramUpload,
  type Refusal,
} from './program-repository';

const MAX_FILE_BYTES = 8 * 1024 * 1024;
const PROJECT_ID = /^[a-z0-9-]{1,64}$/;

type ReadFile = Extract<ProgramFile, { ok: true }>;

/** What each refusal of the repository means to the person who asked. */
const REFUSALS: Record<Refusal | 'no-closing', string> = {
  'not-found': 'Ese programa no es de esta obra.',
  'name-taken': 'La obra ya tiene un programa con ese nombre.',
  closed: 'El programa está cerrado: ya no recibe cambios.',
  'no-date': 'Para activarlo hace falta la fecha de inicio.',
  'no-reason': 'Escribe el motivo: esta revisión reemplaza a la vigente.',
  'no-draft': 'Ese programa no tiene un borrador.',
  'was-in-force': 'Ese programa ya estuvo vigente: no se elimina, se cierra.',
  'not-in-force': 'Solo se cierra un programa que ya estuvo vigente; uno en borrador se elimina.',
  'has-draft': 'Antes de cerrarlo, activa o descarta su borrador.',
  'no-closing': 'Elige si el programa concluyó o quedó sin efecto.',
};

function failure(message: string, preview?: ImportPreview): ImportState {
  return preview ? { status: 'error', message, preview } : { status: 'error', message };
}

function startDate(value: FormDataEntryValue | null): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  return Number.isNaN(Date.parse(`${value}T00:00:00Z`)) ? null : value;
}

/**
 * The reading of the file, with the revision in force of the program it revises (the form's
 * `programId`), when it has one, to compare them.
 */
function previewFor(
  database: DatabaseSync,
  projectId: string,
  file: { name: string; read: ReadFile },
  formData: FormData,
): ImportPreview {
  const preview = previewOf(file.name, file.read);
  const programId = formData.get('programId');
  const inForce =
    typeof programId === 'string' && programId !== ''
      ? selectRevision(database, projectId, programId, 'vigente')
      : null;
  if (!inForce) return preview;
  return {
    ...preview,
    inForce: { revision: inForce.revision, startsOn: inForce.startsOn, program: inForce.program },
  };
}

function refusalMessage(refusal: Refusal, target: SaveTarget): string {
  return refusal === 'name-taken' && target.kind === 'program'
    ? `La obra ya tiene un programa «${target.name}».`
    : REFUSALS[refusal];
}

type SaveInput = { projectId: string; fileName: string; bytes: Uint8Array; read: ReadFile };

/**
 * The program as the form saves it: from its start date (`startsOn`, else the file's) and, when
 * the form asks for another end (`endDay`), stretched to it. `null` when that end is out of reach.
 */
function programToSave(program: WorkProgram, formData: FormData): WorkProgram | null {
  const endDay = endDayOf(formData.get('endDay'), program);
  if (endDay === 'invalid') return null;
  const shaped = endDay === null ? program : stretchProgram(program, endDay);
  const startsOn = startDate(formData.get('startsOn')) ?? program.calendar.startsOn;
  return { ...shaped, calendar: { ...shaped.calendar, startsOn } };
}

/**
 * Stores the upload where the form says, a new program of the obra (`programName`) or the next
 * revision of one of its programs (`programId`): in force with `intent=activate`, else a draft;
 * stretched to the end the form asks for (`endDay`), if any.
 */
function save(database: DatabaseSync, input: SaveInput, formData: FormData): ImportState {
  // A refused save keeps the reading, so the steps can still show it.
  const refused = (message: string) =>
    failure(
      message,
      previewFor(database, input.projectId, { name: input.fileName, read: input.read }, formData),
    );
  const target = saveTargetOf(formData);
  if (typeof target === 'string') return refused(target);
  const program = programToSave(input.read.program, formData);
  if (!program) return refused('No reconocemos la fecha de fin del programa.');
  const upload: ProgramUpload = {
    fileName: input.fileName,
    fileBytes: input.bytes,
    check: input.read.check,
    program,
  };
  const activate = formData.get('intent') === 'activate';
  const importedAt = new Date().toISOString();
  const saved =
    target.kind === 'program'
      ? insertProgram(
          database,
          { projectId: input.projectId, name: target.name, upload, activate },
          importedAt,
        )
      : insertRevision(
          database,
          {
            projectId: input.projectId,
            programId: target.programId,
            upload,
            activate,
            reason: reasonOf(formData.get('reason')),
          },
          importedAt,
        );
  if (typeof saved === 'string') return refused(refusalMessage(saved, target));
  refresh();
  return {
    status: 'saved',
    revision: saved.revision,
    fileName: input.fileName,
    programId: saved.programId,
    activated: saved.status === 'vigente',
  };
}

/**
 * Reads an uploaded program (.xlsx) and returns what was read, compared with the revision in
 * force of the program it revises. With `intent=draft` or `intent=activate` it also stores it
 * (DEC-028) and refreshes the page. `projectId` is bound by the route.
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
  const database = getDatabase();
  const intent = formData.get('intent');
  if (intent !== 'draft' && intent !== 'activate') {
    return {
      status: 'preview',
      preview: previewFor(database, projectId, { name: file.name, read }, formData),
    };
  }
  return save(database, { projectId, fileName: file.name, bytes, read }, formData);
}

type Change = (
  database: DatabaseSync,
  input: { projectId: string; programId: string; formData: FormData },
  at: string,
) => { programId: string | null } | Refusal | 'no-closing';

/** Each change, with the program to show after it (`null` once the program is gone). */
const CHANGES: Record<ChangeOp, Change> = {
  activate: (database, { projectId, programId, formData }, at) => {
    const saved = activateDraft(
      database,
      {
        projectId,
        programId,
        startsOn: startDate(formData.get('startsOn')),
        reason: reasonOf(formData.get('reason')),
      },
      at,
    );
    return typeof saved === 'string' ? saved : { programId };
  },
  discard: (database, input) => {
    const discarded = discardDraft(database, input);
    if (typeof discarded === 'string') return discarded;
    return { programId: discarded.programDeleted ? null : input.programId };
  },
  delete: (database, input) => {
    const deleted = deleteProgram(database, input);
    return deleted === true ? { programId: null } : deleted;
  },
  close: (database, { projectId, programId, formData }, at) => {
    const closing = closingOf(formData.get('closing'));
    if (!closing) return 'no-closing';
    const closed = closeProgram(database, { projectId, programId, closing }, at);
    return closed === true ? { programId } : closed;
  },
};

function changeOpOf(value: FormDataEntryValue | null): ChangeOp | null {
  return typeof value === 'string' && Object.hasOwn(CHANGES, value) ? (value as ChangeOp) : null;
}

/**
 * Changes where one of the obra's programs stands (DEC-027), as the form's `op` says: activate its
 * draft (`startsOn`, `reason`), discard it, delete the program, or close it (`closing`).
 * `projectId` is bound by the route.
 */
export async function changeProgram(
  projectId: string,
  _previous: ChangeState,
  formData: FormData,
): Promise<ChangeState> {
  const op = changeOpOf(formData.get('op'));
  if (!PROJECT_ID.test(projectId) || !op) {
    return { status: 'error', message: 'No reconocemos el cambio.' };
  }
  const programId = String(formData.get('programId') ?? '');
  const changed = CHANGES[op](
    getDatabase(),
    { projectId, programId, formData },
    new Date().toISOString(),
  );
  if (typeof changed === 'string') return { status: 'error', message: REFUSALS[changed] };
  refresh();
  return { status: 'done', op, programId: changed.programId };
}
