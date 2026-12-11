import { createSheet, type CellFill, type Sheet, type SheetCell } from '@/shared/lib/xlsx';
import type { WorkProgram } from '../model/program';

export const GREEN: CellFill = { key: 'theme:9:0.6', color: '#B8DEAB' };
export const PURPLE: CellFill = { key: 'theme:8:0.6', color: '#DFA2D7' };

type Values = Record<string, string | number>;

function position(reference: string): { row: number; col: number } {
  const [, letters = '', digits = '0'] = /^([A-Z]+)(\d+)$/.exec(reference) ?? [];
  const col = [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0);
  return { row: Number(digits), col };
}

function bar(row: number, from: string, to: string, fill: CellFill): SheetCell[] {
  const first = position(`${from}${row}`).col;
  const last = position(`${to}${row}`).col;
  return Array.from({ length: last - first + 1 }, (_, index) => ({
    row,
    col: first + index,
    value: null,
    fill,
  }));
}

/**
 * The CETIS layout in small: two periods of 20 days over ten 2-day columns each, three
 * activities over merged row pairs, the last one with float, and the SUMAS row.
 */
export const PAINTED_VALUES: Values = {
  B6: 'ACTIVIDAD',
  C6: 'DURACIÓN',
  D6: 'COSTO',
  E6: '1--20',
  O6: '21-40',
  B7: 'PRELIMINARES',
  C7: 6,
  D7: 1000,
  F7: 1,
  B9: 'CIMENTACIÓN',
  C9: 24,
  D9: 3000,
  L9: 0.6,
  R9: 1,
  B11: 'INSTALACIONES',
  C11: 8,
  D11: 500,
  V11: 1,
  B13: 'SUMAS',
  E13: 2800,
  O13: 1700,
};

const MERGES = [
  'E6:N6',
  'O6:X6',
  'B7:B8',
  'C7:C8',
  'D7:D8',
  'B9:B10',
  'C9:C10',
  'D9:D10',
  'B11:B12',
  'C11:C12',
  'D11:D12',
];

/** A bar painted on `row` from column `from` to column `to`. */
export type Bar = [row: number, from: string, to: string, fill: CellFill];

/** A sheet of `values` by cell reference, painted `bars`, and merged ranges such as `E6:N6`. */
export function sheetFrom(values: Values, bars: Bar[], merges: string[] = []): Sheet {
  const cells: SheetCell[] = Object.entries(values).map(([reference, value]) => ({
    ...position(reference),
    value,
    fill: null,
  }));
  cells.push(...bars.flatMap(([row, from, to, fill]) => bar(row, from, to, fill)));
  const ranges = merges.map((range) => {
    const [from = '', to = ''] = range.split(':');
    const start = position(from);
    const end = position(to);
    return { top: start.row, left: start.col, bottom: end.row, right: end.col };
  });
  return createSheet('Hoja1', cells, ranges);
}

export function paintedSheet(options: { values?: Values; bars?: boolean } = {}): Sheet {
  const bars: Bar[] =
    options.bars === false
      ? []
      : [
          [8, 'E', 'G', GREEN],
          [10, 'H', 'S', GREEN],
          [12, 'T', 'W', GREEN],
          [12, 'X', 'X', PURPLE],
        ];
  return sheetFrom({ ...PAINTED_VALUES, ...options.values }, bars, MERGES);
}

/** What `paintedSheet()` reads as. */
export const sampleProgram: WorkProgram = {
  calendar: {
    totalDays: 40,
    startsOn: null,
    dayKind: 'natural',
    periods: [
      { label: '1–20', fromDay: 1, toDay: 20 },
      { label: '21–40', fromDay: 21, toDay: 40 },
    ],
  },
  activities: [
    {
      id: 'act-01',
      code: null,
      name: 'PRELIMINARES',
      parentId: null,
      startDay: 1,
      durationDays: 6,
      floatDays: 0,
      predecessors: [],
      cost: 1000,
      plannedProgress: [{ day: 6, cumulative: 1 }],
    },
    {
      id: 'act-02',
      code: null,
      name: 'CIMENTACIÓN',
      parentId: null,
      startDay: 7,
      durationDays: 24,
      floatDays: 0,
      predecessors: [],
      cost: 3000,
      plannedProgress: [
        { day: 20, cumulative: 0.6 },
        { day: 30, cumulative: 1 },
      ],
    },
    {
      id: 'act-03',
      code: null,
      name: 'INSTALACIONES',
      parentId: null,
      startDay: 31,
      durationDays: 8,
      floatDays: 2,
      predecessors: [],
      cost: 500,
      plannedProgress: [{ day: 38, cumulative: 1 }],
    },
  ],
  warnings: [],
};
