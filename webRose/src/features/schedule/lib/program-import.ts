import { readWorkbook, XlsxFormatError } from '@/shared/lib/xlsx';
import type { ImportPreview } from '../model/import-state';
import {
  isCritical,
  programCost,
  programEndDay,
  type ProgramCheck,
  type WorkProgram,
} from '../model/program';
import { readPaintedBars, type PaintedBarsResult } from './painted-bars';

type Failure = Extract<PaintedBarsResult, { ok: false }>['reason'];

export type ProgramFile =
  | {
      ok: true;
      sheetName: string;
      program: WorkProgram;
      check: ProgramCheck;
      colors: ImportPreview['colors'];
    }
  | { ok: false; message: string };

const FAILURES: Record<Failure | 'unreadable', string> = {
  unreadable: 'No pudimos abrir el archivo. Súbelo como libro de Excel (.xlsx).',
  'no-header':
    'No encontramos el encabezado del programa: una columna ACTIVIDAD (o CONCEPTO) junto a DURACIÓN o COSTO.',
  'no-calendar':
    'Encontramos las actividades, pero no el calendario. Escribe los periodos en días ("1-20", "21-40"), en semanas ("S1", "S2") o con la fecha en que empieza cada uno.',
  'no-activities': 'Encontramos el calendario, pero ninguna actividad tiene su barra pintada.',
};

/** How far a sheet got: a later failure says more about what is missing. */
const DEPTH: Record<Failure, number> = { 'no-header': 0, 'no-calendar': 1, 'no-activities': 2 };

/** Reads a program from an .xlsx file: the first sheet drawn as painted bars wins. */
export function readProgramFile(bytes: Uint8Array): ProgramFile {
  let sheets;
  try {
    sheets = readWorkbook(bytes).sheets;
  } catch (error) {
    if (error instanceof XlsxFormatError) return { ok: false, message: FAILURES.unreadable };
    throw error;
  }
  let failure: Failure = 'no-header';
  for (const sheet of sheets) {
    const result = readPaintedBars(sheet);
    if (result.ok) return { ...result, sheetName: sheet.name };
    if (DEPTH[result.reason] > DEPTH[failure]) failure = result.reason;
  }
  return { ok: false, message: FAILURES[failure] };
}

export function previewOf(
  fileName: string,
  file: Extract<ProgramFile, { ok: true }>,
): ImportPreview {
  const { program } = file;
  return {
    fileName,
    sheetName: file.sheetName,
    activities: program.activities.length,
    critical: program.activities.filter(isCritical).length,
    totalDays: program.calendar.totalDays,
    endDay: programEndDay(program),
    periods: program.calendar.periods.length,
    cost: programCost(program),
    check: file.check,
    warnings: program.warnings,
    colors: file.colors,
    program,
    inForce: null,
  };
}
