import { cellReference, type Sheet, type SheetCell } from '@/shared/lib/xlsx';
import type { ProgramWarning } from '../model/program';
import { formatDate } from '../model/program-format';
import { normalized } from './text';

/**
 * The program's start date, when the sheet says it (DEC-028): a cell FECHA DE INICIO, INICIO DE
 * OBRA or INICIO DE LOS TRABAJOS (with or without "de la obra" after it), and the date in the same
 * cell after the label, in the next cells to its right, or under it. A bare INICIO is a column of
 * start dates, not the program's, so it is not read.
 */
const LABEL =
  /^(?:fecha (?:de )?inicio|inicio de (?:la )?obra|inicio de los trabajos)(?: de (?:la )?obra| de los trabajos)?\s*:?\s*(.*)$/;

/** How far right of its label the date may sit, past merged cells. */
const REACH = 6;

const DAY_MS = 24 * 60 * 60 * 1000;
/** Excel's serial of 1970-01-01, and the serials of 2000-01-01 and 2099-12-31. */
const SERIAL_EPOCH = 25569;
const SERIAL_RANGE = [36526, 73050] as const;

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid ? date.toISOString().slice(0, 10) : null;
}

function fullYear(year: number): number {
  return year < 100 ? 2000 + year : year;
}

/** `2027-01-04`, `4/1/2027` (day first, as in Mexico), or `4 de enero de 2027`. */
function dateOfText(text: string): string | null {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (iso) return isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const dayFirst = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(text);
  if (dayFirst) {
    return isoDate(fullYear(Number(dayFirst[3])), Number(dayFirst[2]), Number(dayFirst[1]));
  }
  const words = /^(\d{1,2}) de ([a-z]+)(?: de| del)? (\d{4})$/.exec(text);
  const month = words ? MONTHS.indexOf(words[2] ?? '') + 1 : 0;
  return words && month > 0 ? isoDate(Number(words[3]), month, Number(words[1])) : null;
}

/** A cell's value as an ISO date: an Excel serial in this century, or a date written out. */
export function dateOf(value: SheetCell['value']): string | null {
  if (typeof value === 'number') {
    const [first, last] = SERIAL_RANGE;
    if (value < first || value > last) return null;
    return new Date((Math.floor(value) - SERIAL_EPOCH) * DAY_MS).toISOString().slice(0, 10);
  }
  return typeof value === 'string' ? dateOfText(normalized(value)) : null;
}

/** Where the date of a label may be: the rest of its own cell, the cells to its right, below. */
function candidates(sheet: Sheet, label: SheetCell, rest: string): SheetCell[] {
  const inCell = rest === '' ? [] : [{ ...label, value: rest }];
  const right = Array.from({ length: REACH }, (_, index) =>
    sheet.cell(label.row, label.col + index + 1),
  ).find((cell) => cell !== undefined && cell.value !== null && cell.value !== '');
  const below = sheet.cell(label.row + 1, label.col);
  return [...inCell, ...(right ? [right] : []), ...(below ? [below] : [])];
}

export type StartDate = { startsOn: string; warning: ProgramWarning };

/** The start date read in `cell`, with the note that says it was read there (`from`). */
export function startDateAt(
  startsOn: string,
  cell: Pick<SheetCell, 'row' | 'col'>,
  from = 'de esta celda',
): StartDate {
  return {
    startsOn,
    warning: {
      level: 'info',
      code: 'start-date',
      cell: cellReference(cell.row, cell.col),
      message: `La fecha de inicio, ${formatDate(startsOn)}, se tomó ${from}.`,
    },
  };
}

/** The start date the sheet gives, with the note that says where it was read; `null` without one. */
export function readStartDate(sheet: Sheet): StartDate | null {
  for (const cell of sheet.cells) {
    const match = LABEL.exec(normalized(cell.value));
    if (!match) continue;
    for (const candidate of candidates(sheet, cell, match[1] ?? '')) {
      const startsOn = dateOf(candidate.value);
      if (startsOn) return startDateAt(startsOn, candidate);
    }
  }
  return null;
}
