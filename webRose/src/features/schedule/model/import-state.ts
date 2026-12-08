import type { ProgramCheck, ProgramWarning } from './program';

/** What the import shows before the program is saved, so the reading can be checked first. */
export type ImportPreview = {
  fileName: string;
  sheetName: string;
  activities: number;
  critical: number;
  totalDays: number;
  endDay: number;
  periods: number;
  cost: number | null;
  check: ProgramCheck;
  warnings: ProgramWarning[];
  colors: { execution: string | null; float: string | null };
};

/** State of the program upload: the server action returns the next one. */
export type ImportState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | { status: 'preview'; preview: ImportPreview }
  | { status: 'saved'; revision: number; fileName: string; programId: string };

export type ImportAction = (previous: ImportState, formData: FormData) => Promise<ImportState>;

export const idleImport: ImportState = { status: 'idle' };

/** Where a saved upload goes: a new revision of one of the obra's programs, or a new program. */
export type SaveTarget =
  { kind: 'revision'; programId: string } | { kind: 'program'; name: string };

export const PROGRAM_NAME_MAX = 80;

const PROGRAM_ID = /^\d{1,12}$/;

/**
 * Reads the upload form's target: `programId` for a new revision of that program, otherwise
 * `programName` for a new program, its spaces tidied. A string is the reason it cannot be saved.
 */
export function saveTargetOf(formData: FormData): SaveTarget | string {
  const programId = formData.get('programId');
  if (typeof programId === 'string' && programId !== '') {
    return PROGRAM_ID.test(programId)
      ? { kind: 'revision', programId }
      : 'No reconocemos el programa.';
  }
  const name = String(formData.get('programName') ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  if (name === '') return 'Ponle nombre al programa.';
  if (name.length > PROGRAM_NAME_MAX) {
    return `El nombre del programa admite hasta ${PROGRAM_NAME_MAX} caracteres.`;
  }
  return { kind: 'program', name };
}

/** The name a new program suggests for itself: its file's name, without the extension. */
export function suggestedProgramName(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .trim()
    .slice(0, PROGRAM_NAME_MAX);
}
