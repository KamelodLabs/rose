import type { Sheet, SheetCell } from '@/shared/lib/xlsx';
import type { ProgramPeriod } from '../model/program';
import { dayOf } from '../model/program-format';
import { dateOf } from './start-date';
import { normalized } from './text';

/**
 * The calendar across a program's header row: its periods, each over the columns its label spans,
 * written in days ("1-20", "21-40", "1 al 20"), in weeks ("S1", "Sem 2", "Semana 3") or as the
 * date each one starts ("04/01/2027", or a date of Excel). Dated, the first date is the program's
 * start and the step between the first two, the length of every period.
 */

export type HeaderPeriod = ProgramPeriod & { left: number; right: number };

export type PeriodHeader = {
  periods: HeaderPeriod[];
  /** The first period's date when the header is dated, and its cell. */
  start: { startsOn: string; cell: SheetCell } | null;
};

const DAY_RANGE = /^(\d+)\s*(?:-+|–|—|a|al)\s*(\d+)$/;
const WEEK = /^(?:s|sem|semana)\.?\s*-?\s*(\d+)$/;

type Label = { cell: SheetCell; right: number };

/** The header's cells right of the activity names, each with the last column it spans. */
function labelsOf(sheet: Sheet, row: number, after: number): Label[] {
  return sheet.cells
    .filter((cell) => cell.row === row && cell.col > after && cell.value !== null)
    .map((cell) => ({ cell, right: sheet.mergeAt(cell.row, cell.col)?.right ?? cell.col }))
    .sort((a, b) => a.cell.col - b.cell.col);
}

function period(label: string, fromDay: number, toDay: number, at: Label): HeaderPeriod {
  return { label, fromDay, toDay, left: at.cell.col, right: at.right };
}

function inDays(labels: Label[]): HeaderPeriod[] {
  return labels.flatMap((at) => {
    const match = DAY_RANGE.exec(normalized(at.cell.value));
    if (!match) return [];
    const [fromDay, toDay] = [Number(match[1]), Number(match[2])];
    return [period(`${fromDay}–${toDay}`, fromDay, toDay, at)];
  });
}

function inWeeks(labels: Label[]): HeaderPeriod[] {
  return labels.flatMap((at) => {
    const match = WEEK.exec(normalized(at.cell.value));
    if (!match) return [];
    const week = Number(match[1]);
    return [period(`S${week}`, (week - 1) * 7 + 1, week * 7, at)];
  });
}

function inDates(labels: Label[]): PeriodHeader {
  const dated = labels.flatMap((at) => {
    const iso = dateOf(at.cell.value);
    return iso ? [{ iso, at }] : [];
  });
  const [first, second] = dated;
  if (!first || !second) return { periods: [], start: null };
  const step = dayOf(first.iso, second.iso) - 1;
  const periods = dated.map(({ iso, at }) => {
    const fromDay = dayOf(first.iso, iso);
    const toDay = fromDay + step - 1;
    return period(`${fromDay}–${toDay}`, fromDay, toDay, at);
  });
  return { periods, start: { startsOn: first.iso, cell: first.at.cell } };
}

/**
 * Reads the periods across `row`, right of column `after`: in days, else in weeks, else dated.
 * Whether they follow one another evenly is for the calendar to judge.
 */
export function readPeriodHeader(sheet: Sheet, row: number, after: number): PeriodHeader {
  const labels = labelsOf(sheet, row, after);
  for (const read of [inDays, inWeeks]) {
    const periods = read(labels).sort((a, b) => a.fromDay - b.fromDay);
    if (periods.length > 0) return { periods, start: null };
  }
  return inDates(labels);
}
