import type { ProgramCheck, ProgramWarning, WorkProgram } from './program';

/** The revision in force of the program an upload revises, to compare the upload with. */
export type InForceComparison = {
  revision: number;
  startsOn: string | null;
  program: WorkProgram;
};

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
  /** What was read, drawn in the reading step. */
  program: WorkProgram;
  /** Set when the upload revises a program that has a revision in force. */
  inForce: InForceComparison | null;
};

/**
 * State of the program upload: the server action returns the next one. A failed save keeps the
 * reading, so the steps after it can still show it.
 */
export type ImportState =
  | { status: 'idle' }
  | { status: 'error'; message: string; preview?: ImportPreview }
  | { status: 'preview'; preview: ImportPreview }
  | { status: 'saved'; revision: number; fileName: string; programId: string; activated: boolean };

export type ImportAction = (previous: ImportState, formData: FormData) => Promise<ImportState>;

export const idleImport: ImportState = { status: 'idle' };

/** What the upload form asks for: the reading, or saving it as a draft or in force. */
export type ImportIntent = 'preview' | 'draft' | 'activate';

/** Where a saved upload goes: a new revision of one of the obra's programs, or a new program. */
export type SaveTarget =
  { kind: 'revision'; programId: string } | { kind: 'program'; name: string };

export const PROGRAM_NAME_MAX = 80;
export const REASON_MAX = 200;

const PROGRAM_ID = /^\d{1,12}$/;

/** Text from a form with its spaces tidied. */
function tidy(value: FormDataEntryValue | null): string {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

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
  const name = tidy(formData.get('programName'));
  if (name === '') return 'Ponle nombre al programa.';
  if (name.length > PROGRAM_NAME_MAX) {
    return `El nombre del programa admite hasta ${PROGRAM_NAME_MAX} caracteres.`;
  }
  return { kind: 'program', name };
}

/** Why a revision replaces the one in force, its spaces tidied and cut to REASON_MAX; or `null`. */
export function reasonOf(value: FormDataEntryValue | null): string | null {
  const reason = tidy(value).slice(0, REASON_MAX);
  return reason === '' ? null : reason;
}

/** The name a new program suggests for itself: its file's name, without the extension. */
export function suggestedProgramName(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, '')
    .trim()
    .slice(0, PROGRAM_NAME_MAX);
}

/**
 * What the details step was given: `null` where the person typed nothing yet. `endDay` is the day
 * the program is stretched (or shrunk) to end on; `null` keeps its file's.
 */
export type UploadDetails = {
  name: string | null;
  startsOn: string | null;
  reason: string;
  endDay: number | null;
};

export const NO_DETAILS: UploadDetails = { name: null, startsOn: null, reason: '', endDay: null };

/** The details step's values, and where the name and the date came from when nobody typed them. */
export type DetailValues = {
  name: string;
  startsOn: string;
  reason: string;
  /** The day the program is asked to end on; `null` keeps its file's. */
  endDay: number | null;
  nameFrom: 'archivo' | null;
  dateFrom: 'archivo' | 'vigente' | null;
};

/** The start date the step proposes: the file's (DEC-028), else the revision in force's. */
function proposedDate(preview: ImportPreview | null): Pick<DetailValues, 'startsOn' | 'dateFrom'> {
  const fromFile = preview?.program.calendar.startsOn;
  if (fromFile) return { startsOn: fromFile, dateFrom: 'archivo' };
  const fromInForce = preview?.inForce?.startsOn;
  return fromInForce
    ? { startsOn: fromInForce, dateFrom: 'vigente' }
    : { startsOn: '', dateFrom: null };
}

/**
 * The details step's values: what the person typed, otherwise the file's name and the proposed
 * start date, with where that came from.
 */
export function detailValues(
  details: UploadDetails,
  fileName: string,
  preview: ImportPreview | null,
): DetailValues {
  const typed = details.startsOn !== null;
  const proposed = proposedDate(preview);
  return {
    name: details.name ?? suggestedProgramName(fileName),
    startsOn: typed ? (details.startsOn ?? '') : proposed.startsOn,
    reason: details.reason,
    endDay: details.endDay,
    nameFrom: details.name === null ? 'archivo' : null,
    dateFrom: typed ? null : proposed.dateFrom,
  };
}
