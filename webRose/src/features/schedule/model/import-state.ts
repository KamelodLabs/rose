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
  | { status: 'saved'; revision: number; fileName: string };

export type ImportAction = (previous: ImportState, formData: FormData) => Promise<ImportState>;

export const idleImport: ImportState = { status: 'idle' };
