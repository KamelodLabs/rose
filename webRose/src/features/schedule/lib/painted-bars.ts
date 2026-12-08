import { cellReference, type CellFill, type Sheet } from '@/shared/lib/xlsx';
import {
  programCost,
  programmedCurve,
  type ProgramActivity,
  type ProgramCheck,
  type ProgramPeriod,
  type ProgramWarning,
  type ProgressPoint,
  type WorkProgram,
} from '../model/program';

/**
 * Reads a program drawn as painted cells: one row (or a merged pair of rows) per activity with
 * ACTIVIDAD, DURACIÓN and COSTO; periods in days ("1-20", "21-40") across the header; bars as
 * filled cells, the first colour for execution and a later one for float (holgura); cumulative
 * percentages over the bars; and a SUMAS row that checks the reading.
 */

type Header = { row: number; nameCol: number; durationCol: number | null; costCol: number | null };
type CalendarPeriod = ProgramPeriod & { left: number; right: number };
type Calendar = { periods: CalendarPeriod[]; daysPerColumn: number; first: number; last: number };
type Source = {
  name: string;
  top: number;
  bottom: number;
  duration: number | null;
  cost: number | null;
};
type Run = { fill: CellFill; left: number; right: number };
type Roles = { execution: string | null; float: string | null };

export type PaintedBarsResult =
  | {
      ok: true;
      program: WorkProgram;
      check: ProgramCheck;
      colors: { execution: string | null; float: string | null };
    }
  | { ok: false; reason: 'no-header' | 'no-calendar' | 'no-activities' };

const NAME_HEADER = /^(actividad|actividades|concepto|conceptos|partida|partidas|descripcion)$/;
const DURATION_HEADER = /^(duracion|dias|plazo)/;
const COST_HEADER = /^(costo|importe|monto)/;
const TOTALS_ROW = /^(suma|total)/;
const PERIOD_LABEL = /^(\d+)\s*(?:-+|–|—|a|al)\s*(\d+)$/;

function normalized(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function numberAt(sheet: Sheet, row: number, col: number | null): number | null {
  const value = col === null ? null : sheet.cell(row, col)?.value;
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !/^\s*[\d.,]+\s*$/.test(value)) return null;
  const parsed = Number(value.replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

function findHeader(sheet: Sheet): Header | null {
  for (const cell of sheet.cells) {
    if (!NAME_HEADER.test(normalized(cell.value))) continue;
    const row = sheet.cells.filter((other) => other.row === cell.row);
    const colOf = (pattern: RegExp) =>
      row.find((other) => pattern.test(normalized(other.value)))?.col ?? null;
    const durationCol = colOf(DURATION_HEADER);
    const costCol = colOf(COST_HEADER);
    if (durationCol !== null || costCol !== null) {
      return { row: cell.row, nameCol: cell.col, durationCol, costCol };
    }
  }
  return null;
}

function readPeriods(sheet: Sheet, header: Header): CalendarPeriod[] {
  return sheet.cells
    .filter((cell) => cell.row === header.row && cell.col > header.nameCol)
    .flatMap((cell) => {
      const match = PERIOD_LABEL.exec(normalized(cell.value));
      if (!match) return [];
      const fromDay = Number(match[1]);
      const toDay = Number(match[2]);
      const right = sheet.mergeAt(cell.row, cell.col)?.right ?? cell.col;
      return [{ label: `${fromDay}–${toDay}`, fromDay, toDay, left: cell.col, right }];
    })
    .sort((a, b) => a.fromDay - b.fromDay);
}

function findCalendar(sheet: Sheet, header: Header): Calendar | null {
  const periods = readPeriods(sheet, header);
  const first = periods[0];
  if (!first) return null;
  const daysPerColumn = (first.toDay - first.fromDay + 1) / (first.right - first.left + 1);
  const consistent = periods.every((period, index) => {
    const previous = periods[index - 1];
    const days = period.toDay - period.fromDay + 1;
    const follows =
      !previous || (period.fromDay === previous.toDay + 1 && period.left > previous.right);
    return follows && days === daysPerColumn * (period.right - period.left + 1);
  });
  if (!consistent || !Number.isInteger(daysPerColumn) || daysPerColumn < 1) return null;
  const last = Math.max(...periods.map((period) => period.right));
  return { periods, daysPerColumn, first: first.left, last };
}

function columnDays(calendar: Calendar, col: number): { from: number; to: number } {
  const period =
    calendar.periods.find((candidate) => col >= candidate.left && col <= candidate.right) ??
    calendar.periods[0];
  const from = (period?.fromDay ?? 1) + (col - (period?.left ?? col)) * calendar.daysPerColumn;
  return { from, to: from + calendar.daysPerColumn - 1 };
}

function findTotalsRow(sheet: Sheet, header: Header): number | null {
  const totals = sheet.cells.find(
    (cell) =>
      cell.col === header.nameCol &&
      cell.row > header.row &&
      TOTALS_ROW.test(normalized(cell.value)),
  );
  return totals?.row ?? null;
}

function readSources(sheet: Sheet, header: Header, endRow: number): Source[] {
  return sheet.cells.flatMap((cell) => {
    const inBody = cell.col === header.nameCol && cell.row > header.row && cell.row < endRow;
    if (!inBody || typeof cell.value !== 'string' || !cell.value.trim()) return [];
    return [
      {
        name: cell.value.replace(/\s+/g, ' ').trim(),
        top: cell.row,
        bottom: sheet.mergeAt(cell.row, cell.col)?.bottom ?? cell.row,
        duration: numberAt(sheet, cell.row, header.durationCol),
        cost: numberAt(sheet, cell.row, header.costCol),
      },
    ];
  });
}

function fillAt(sheet: Sheet, source: Source, col: number): CellFill | null {
  for (let row = source.top; row <= source.bottom; row += 1) {
    const fill = sheet.cell(row, col)?.fill;
    if (fill) return fill;
  }
  return null;
}

function readRuns(sheet: Sheet, source: Source, calendar: Calendar): Run[] {
  const runs: Run[] = [];
  for (let col = calendar.first; col <= calendar.last; col += 1) {
    const fill = fillAt(sheet, source, col);
    const last = runs[runs.length - 1];
    if (!fill) continue;
    if (last && last.fill.key === fill.key && last.right === col - 1) last.right = col;
    else runs.push({ fill, left: col, right: col });
  }
  return runs;
}

function topKey(votes: Map<string, number>): string | null {
  let best: string | null = null;
  for (const [key, count] of votes) if (best === null || count > (votes.get(best) ?? 0)) best = key;
  return best;
}

/** The colour most bars start with is execution; the one that most often follows it is float. */
function colorRoles(runsByActivity: Run[][]): Roles {
  const first = new Map<string, number>();
  const later = new Map<string, number>();
  for (const runs of runsByActivity) {
    const opening = runs[0]?.fill.key;
    if (!opening) continue;
    first.set(opening, (first.get(opening) ?? 0) + 1);
    for (const run of runs.slice(1)) {
      if (run.fill.key !== opening) later.set(run.fill.key, (later.get(run.fill.key) ?? 0) + 1);
    }
  }
  const execution = topKey(first);
  if (execution) later.delete(execution);
  return { execution, float: topKey(later) };
}

type Span = { start: number; end: number };

function readPercentages(
  sheet: Sheet,
  source: Source,
  calendar: Calendar,
): { col: number; value: number }[] {
  const found: { col: number; value: number }[] = [];
  for (let row = source.top; row <= source.bottom; row += 1) {
    for (let col = calendar.first; col <= calendar.last; col += 1) {
      const value = sheet.cell(row, col)?.value;
      if (typeof value === 'number' && value > 0 && value <= 100) found.push({ col, value });
    }
  }
  const asPercent = found.some((entry) => entry.value > 1);
  return found.map((entry) => ({
    col: entry.col,
    value: asPercent ? entry.value / 100 : entry.value,
  }));
}

/** Each percentage is the share done by the end of its period, or by the activity's end. */
function plannedProgress(
  sheet: Sheet,
  source: Source,
  calendar: Calendar,
  span: Span,
): ProgressPoint[] {
  const points: ProgressPoint[] = [];
  const labels = readPercentages(sheet, source, calendar).map(({ col, value }) => {
    const period = calendar.periods.find(
      (candidate) => col >= candidate.left && col <= candidate.right,
    );
    const day = Math.max(span.start, Math.min(period?.toDay ?? span.end, span.end));
    return { day, cumulative: Math.round(value * 10000) / 10000 };
  });
  for (const label of labels.sort((a, b) => a.day - b.day || a.cumulative - b.cumulative)) {
    const last = points[points.length - 1];
    if (last && last.day === label.day)
      last.cumulative = Math.max(last.cumulative, label.cumulative);
    else if (!last || label.cumulative >= last.cumulative) points.push({ ...label });
  }
  const last = points[points.length - 1];
  if (last && last.cumulative < 1) points.push({ day: span.end, cumulative: 1 });
  return points;
}

type BuildInput = {
  sheet: Sheet;
  header: Header;
  calendar: Calendar;
  roles: Roles;
};

function durationWarning(input: BuildInput, source: Source, painted: number): ProgramWarning[] {
  const declared = source.duration;
  if (declared === null || Math.abs(painted - declared) < 1) return [];
  const rounding = Math.abs(painted - declared) < input.calendar.daysPerColumn;
  const col = input.header.durationCol ?? input.header.nameCol;
  return [
    {
      level: rounding ? 'info' : 'warning',
      code: 'duration-vs-bar',
      cell: cellReference(source.top, col),
      message: `${source.name}: la barra cubre ${painted} días y DURACIÓN dice ${declared}; se usa DURACIÓN.`,
    },
  ];
}

function floatDays(runs: Run[], input: BuildInput, barRight: number, end: number): number | null {
  if (input.roles.float === null) return null;
  const float = runs.filter((run) => run.fill.key === input.roles.float && run.left > barRight);
  const lastCol = Math.max(0, ...float.map((run) => run.right));
  return lastCol === 0 ? 0 : Math.max(0, columnDays(input.calendar, lastCol).to - end);
}

function buildActivity(
  input: BuildInput,
  source: Source,
  runs: Run[],
): { activity: ProgramActivity | null; warnings: ProgramWarning[] } {
  const bar = runs.filter((run) => run.fill.key === input.roles.execution);
  const first = bar[0];
  if (!first) {
    const cell = cellReference(source.top, input.header.nameCol);
    const message = `${source.name}: no tiene barra pintada; no se pudo ubicar en el calendario.`;
    return { activity: null, warnings: [{ level: 'warning', code: 'no-bar', cell, message }] };
  }
  const right = Math.max(...bar.map((run) => run.right));
  const start = columnDays(input.calendar, first.left).from;
  const painted = (right - first.left + 1) * input.calendar.daysPerColumn;
  const durationDays = source.duration && source.duration > 0 ? source.duration : painted;
  const end = start + Math.ceil(durationDays) - 1;
  const activity: ProgramActivity = {
    id: '',
    code: null,
    name: source.name,
    parentId: null,
    startDay: start,
    durationDays,
    floatDays: floatDays(runs, input, right, end),
    predecessors: [],
    cost: source.cost,
    plannedProgress: plannedProgress(input.sheet, source, input.calendar, { start, end }),
  };
  return { activity, warnings: durationWarning(input, source, painted) };
}

function checkPeriodSums(
  input: BuildInput,
  program: WorkProgram,
  totalsRow: number | null,
): ProgramCheck {
  const absent: ProgramCheck = { periodSums: 'absent', largestGap: 0 };
  if (totalsRow === null) return absent;
  const declared = input.calendar.periods.map((period) =>
    numberAt(input.sheet, totalsRow, period.left),
  );
  const curve = programmedCurve(program);
  if (declared.every((value) => value === null) || curve.some((step) => step.amount === null)) {
    return absent;
  }
  const largestGap = Math.max(
    ...curve.map((step, index) => Math.abs((step.amount ?? 0) - (declared[index] ?? 0))),
  );
  const tolerance = Math.max(0.01, (programCost(program) ?? 0) * 1e-6);
  return {
    periodSums: largestGap <= tolerance ? 'match' : 'mismatch',
    largestGap: Math.round(largestGap * 100) / 100,
  };
}

function colorOf(runs: Run[][], key: string | null): string | null {
  return runs.flat().find((run) => run.fill.key === key)?.fill.color ?? null;
}

/** Reads one worksheet drawn as painted bars, or says why it is not one. */
export function readPaintedBars(sheet: Sheet): PaintedBarsResult {
  const header = findHeader(sheet);
  if (!header) return { ok: false, reason: 'no-header' };
  const calendar = findCalendar(sheet, header);
  if (!calendar) return { ok: false, reason: 'no-calendar' };
  const totalsRow = findTotalsRow(sheet, header);
  const sources = readSources(sheet, header, totalsRow ?? Number.POSITIVE_INFINITY);
  const runs = sources.map((source) => readRuns(sheet, source, calendar));
  const input: BuildInput = { sheet, header, calendar, roles: colorRoles(runs) };
  const warnings: ProgramWarning[] = [];
  const activities: ProgramActivity[] = [];
  sources.forEach((source, index) => {
    const built = buildActivity(input, source, runs[index] ?? []);
    warnings.push(...built.warnings);
    if (built.activity) {
      activities.push({
        ...built.activity,
        id: `act-${String(activities.length + 1).padStart(2, '0')}`,
      });
    }
  });
  if (activities.length === 0) return { ok: false, reason: 'no-activities' };
  const periods = calendar.periods.map(({ label, fromDay, toDay }) => ({ label, fromDay, toDay }));
  const totalDays = periods[periods.length - 1]?.toDay ?? 0;
  const program: WorkProgram = {
    calendar: { totalDays, startsOn: null, dayKind: 'natural', periods },
    activities,
    warnings,
  };
  return {
    ok: true,
    program,
    check: checkPeriodSums(input, program, totalsRow),
    colors: {
      execution: colorOf(runs, input.roles.execution),
      float: colorOf(runs, input.roles.float),
    },
  };
}
