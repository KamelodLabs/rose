import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildXlsx, STYLES, THEME, worksheet } from '@/shared/lib/__tests__/xlsx-fixture';
import { readPaintedBars } from '../lib/painted-bars';
import { previewOf, readProgramFile } from '../lib/program-import';
import {
  detailValues,
  NO_DETAILS,
  PROGRAM_NAME_MAX,
  REASON_MAX,
  reasonOf,
  saveTargetOf,
  suggestedProgramName,
  type ImportPreview,
} from '../model/import-state';
import { GREEN, paintedSheet, PURPLE, sampleProgram, sheetFrom } from './program-fixture';

function read(options?: Parameters<typeof paintedSheet>[0]) {
  const result = readPaintedBars(paintedSheet(options));
  if (!result.ok) throw new Error(`expected a program, got ${result.reason}`);
  return result;
}

describe('readPaintedBars', () => {
  it('reads activities, float, percentages and periods from painted cells', () => {
    const result = read();
    expect(result.program).toEqual(sampleProgram);
    expect(result.colors).toEqual({ execution: GREEN.color, float: PURPLE.color });
  });

  it('checks the reading against the SUMAS row', () => {
    expect(read().check).toEqual({ periodSums: 'match', largestGap: 0 });
    expect(read({ values: { E13: 2900 } }).check).toEqual({
      periodSums: 'mismatch',
      largestGap: 100,
    });
    expect(read({ values: { B13: '' } }).check).toEqual({ periodSums: 'absent', largestGap: 0 });
  });

  it('keeps DURACIÓN over the painted bar and says so', () => {
    const rounded = read({ values: { C9: 25 } });
    expect(rounded.program.activities[1]?.durationDays).toBe(25);
    expect(rounded.program.warnings).toEqual([
      expect.objectContaining({ level: 'info', code: 'duration-vs-bar', cell: 'C9' }),
    ]);
    const wrong = read({ values: { C9: 40 } });
    expect(wrong.program.warnings[0]?.level).toBe('warning');
  });

  it('reads percentages written as 60 and 100', () => {
    const result = read({ values: { L9: 60, R9: 100, F7: 100, V11: 100 } });
    expect(result.program.activities[1]?.plannedProgress).toEqual(
      sampleProgram.activities[1]?.plannedProgress,
    );
  });

  it('says which part of the layout is missing', () => {
    expect(readPaintedBars(paintedSheet({ values: { B6: 'TAREA' } }))).toEqual({
      ok: false,
      reason: 'no-header',
    });
    expect(readPaintedBars(paintedSheet({ values: { E6: 'ENERO', O6: 'FEBRERO' } }))).toEqual({
      ok: false,
      reason: 'no-calendar',
    });
    expect(readPaintedBars(paintedSheet({ bars: false }))).toEqual({
      ok: false,
      reason: 'no-activities',
    });
  });
});

const ROWS = `
<row r="6"><c r="B6" t="inlineStr"><is><t>ACTIVIDAD</t></is></c><c r="C6" t="inlineStr"><is><t>DURACIÓN</t></is></c>
<c r="D6" t="inlineStr"><is><t>COSTO</t></is></c><c r="E6" t="inlineStr"><is><t>1--4</t></is></c></row>
<row r="7"><c r="B7" t="inlineStr"><is><t>LIMPIEZA</t></is></c><c r="C7"><v>2</v></c><c r="D7"><v>2185.37</v></c>
<c r="E7" s="1"/><c r="F7" s="3"/></row>`;

describe('readPaintedBars start date', () => {
  it('takes the program’s start date from the sheet when it says it', () => {
    const dated = read({ values: { B3: 'FECHA DE INICIO:', D3: 46391 } });
    expect(dated.program.calendar.startsOn).toBe('2027-01-04');
    expect(dated.program.warnings[0]).toEqual(
      expect.objectContaining({ code: 'start-date', cell: 'D3' }),
    );
    expect(read().program.calendar.startsOn).toBeNull();
  });
});

describe('readPaintedBars calendars in weeks and dates', () => {
  /** Three columns of a week each, and two activities: two weeks, then the third. */
  const header = { B6: 'ACTIVIDAD', C6: 'DURACIÓN', B7: 'EXCAVACIÓN', C7: 14, B8: 'MUROS', C8: 7 };
  const bars: Parameters<typeof sheetFrom>[1] = [
    [7, 'E', 'F', GREEN],
    [8, 'G', 'G', GREEN],
  ];
  const days = (result: ReturnType<typeof readPaintedBars>) =>
    result.ok ? result.program.activities.map((a) => `${a.startDay}+${a.durationDays}`) : result;

  it('reads periods in weeks', () => {
    const result = readPaintedBars(
      sheetFrom({ ...header, E6: 'S1', F6: 'Sem. 2', G6: 'SEMANA 3' }, bars),
    );
    expect(days(result)).toEqual(['1+14', '15+7']);
    expect(result.ok && result.program.calendar.periods.map((period) => period.label)).toEqual([
      'S1',
      'S2',
      'S3',
    ]);
    expect(result.ok && result.program.calendar.startsOn).toBeNull();
  });

  it('reads dated periods, the first date being the program’s start', () => {
    // 4 January 2027 as Excel keeps it, then the next two Mondays; a start cell says otherwise.
    const dated = { ...header, E6: 46391, F6: '11/01/2027', G6: '18/01/2027' };
    const result = readPaintedBars(
      sheetFrom({ ...dated, B3: 'FECHA DE INICIO:', D3: '01/02/2027' }, bars),
    );
    expect(days(result)).toEqual(['1+14', '15+7']);
    expect(result.ok && result.program.calendar.startsOn).toBe('2027-01-04');
    expect(result.ok && result.program.warnings[0]).toEqual(
      expect.objectContaining({
        code: 'start-date',
        cell: 'E6',
        message: 'La fecha de inicio, 4 ene 2027, se tomó del calendario.',
      }),
    );
    // Months are not even: they are not read as periods.
    const monthly = { ...header, E6: '01/01/2027', F6: '01/02/2027', G6: '01/03/2027' };
    expect(readPaintedBars(sheetFrom(monthly, bars))).toEqual({
      ok: false,
      reason: 'no-calendar',
    });
  });
});

describe('readProgramFile', () => {
  it('reads a program from an .xlsx file', () => {
    const bytes = buildXlsx({
      sheets: [{ name: 'Hoja1', xml: worksheet(ROWS, ['E6:F6']) }],
      styles: STYLES,
      theme: THEME,
    });
    const file = readProgramFile(bytes);
    if (!file.ok) throw new Error(file.message);
    expect(file.sheetName).toBe('Hoja1');
    expect(file.program.activities).toEqual([
      expect.objectContaining({
        name: 'LIMPIEZA',
        startDay: 1,
        durationDays: 2,
        floatDays: null,
        cost: 2185.37,
      }),
    ]);
    expect(previewOf('programa.xlsx', file)).toEqual(
      expect.objectContaining({
        fileName: 'programa.xlsx',
        activities: 1,
        critical: 0,
        totalDays: 4,
        endDay: 2,
      }),
    );
  });

  it('explains what went wrong in Spanish', () => {
    expect(readProgramFile(new TextEncoder().encode('no es excel'))).toEqual({
      ok: false,
      message: 'No pudimos abrir el archivo. Súbelo como libro de Excel (.xlsx).',
    });
    const noBars = buildXlsx({
      sheets: [{ name: 'Hoja1', xml: worksheet(ROWS.replace(' s="1"', ''), ['E6:F6']) }],
    });
    expect(readProgramFile(noBars)).toEqual({
      ok: false,
      message: 'Encontramos el calendario, pero ninguna actividad tiene su barra pintada.',
    });
  });
});

describe('the template', () => {
  it('reads as a program just as it downloads, with no notes', () => {
    // Vitest runs from webRose/, whose public/ folder the page serves.
    const template = join(process.cwd(), 'public', 'plantilla-programa-de-obra.xlsx');
    const file = readProgramFile(new Uint8Array(readFileSync(template)));
    if (!file.ok) throw new Error(file.message);
    expect(file.sheetName).toBe('PROGRAMA');
    expect(
      file.program.activities.map(
        (activity) => `${activity.name} ${activity.startDay}+${activity.durationDays}`,
      ),
    ).toEqual([
      'PRELIMINARES 1+6',
      'CIMENTACIÓN 7+20',
      'ESTRUCTURA 21+24',
      'ALBAÑILERÍA 37+20',
      'INSTALACIONES 41+24',
      'ACABADOS 55+18',
      'LIMPIEZA Y ENTREGA 73+6',
    ]);
    expect(file.program.activities.map((activity) => activity.floatDays)).toEqual([
      0, 0, 0, 0, 6, 0, 0,
    ]);
    expect(file.program.calendar).toEqual(
      expect.objectContaining({ totalDays: 80, startsOn: null }),
    );
    expect(file.program.warnings).toEqual([]);
    expect(previewOf('plantilla.xlsx', file)).toEqual(
      expect.objectContaining({ endDay: 78, cost: 1980000 }),
    );
  });
});

describe('saveTargetOf', () => {
  function form(fields: Record<string, string>): FormData {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.set(key, value);
    return data;
  }

  it('saves a new revision of the program the form names', () => {
    expect(saveTargetOf(form({ programId: '12', programName: 'Otro' }))).toEqual({
      kind: 'revision',
      programId: '12',
    });
    expect(saveTargetOf(form({ programId: '1; DROP TABLE x' }))).toBe(
      'No reconocemos el programa.',
    );
  });

  it('otherwise makes a new program, its name tidied', () => {
    expect(saveTargetOf(form({ programId: '', programName: '  Torre   B \n acabados ' }))).toEqual({
      kind: 'program',
      name: 'Torre B acabados',
    });
    expect(saveTargetOf(form({ programName: '   ' }))).toBe('Ponle nombre al programa.');
    expect(saveTargetOf(new FormData())).toBe('Ponle nombre al programa.');
    const longest = 'x'.repeat(PROGRAM_NAME_MAX);
    expect(saveTargetOf(form({ programName: longest }))).toEqual({
      kind: 'program',
      name: longest,
    });
    expect(saveTargetOf(form({ programName: `${longest}x` }))).toBe(
      'El nombre del programa admite hasta 80 caracteres.',
    );
  });
});

describe('suggestedProgramName', () => {
  it('names a new program after its file', () => {
    expect(suggestedProgramName('PROGRAMA DE OBRA.xlsx')).toBe('PROGRAMA DE OBRA');
    expect(suggestedProgramName('torre.b.v2.xlsx')).toBe('torre.b.v2');
    expect(suggestedProgramName(' acabados .xlsx')).toBe('acabados');
    expect(suggestedProgramName(`${'a'.repeat(90)}.xlsx`)).toHaveLength(PROGRAM_NAME_MAX);
  });
});

describe('reasonOf', () => {
  it('keeps why a revision replaces the one in force, tidied and cut', () => {
    expect(reasonOf('  Atraso   por \n lluvias ')).toBe('Atraso por lluvias');
    expect(reasonOf('   ')).toBeNull();
    expect(reasonOf(null)).toBeNull();
    expect(reasonOf('x'.repeat(REASON_MAX + 5))).toHaveLength(REASON_MAX);
  });
});

describe('detailValues', () => {
  const reading = (startsOn: string | null, inForce: string | null): ImportPreview =>
    ({
      program: { ...sampleProgram, calendar: { ...sampleProgram.calendar, startsOn } },
      inForce: inForce === null ? null : { revision: 2, startsOn: inForce, program: sampleProgram },
    }) as ImportPreview;

  it('proposes the file’s name and start date, else the revision in force’s date', () => {
    expect(detailValues(NO_DETAILS, 'Torre B.xlsx', reading('2027-02-01', '2027-01-04'))).toEqual({
      name: 'Torre B',
      startsOn: '2027-02-01',
      reason: '',
      endDay: null,
      nameFrom: 'archivo',
      dateFrom: 'archivo',
    });
    expect(detailValues(NO_DETAILS, 'Torre B.xlsx', reading(null, '2027-01-04'))).toEqual(
      expect.objectContaining({ startsOn: '2027-01-04', dateFrom: 'vigente' }),
    );
    expect(detailValues(NO_DETAILS, 'Torre B.xlsx', reading(null, null))).toEqual(
      expect.objectContaining({ startsOn: '', dateFrom: null }),
    );
  });

  it('keeps what the person typed, even a date cleared', () => {
    const typed = { name: 'Acabados', startsOn: '', reason: 'Lluvias', endDay: 45 };
    expect(detailValues(typed, 'Torre B.xlsx', reading('2027-02-01', null))).toEqual({
      name: 'Acabados',
      startsOn: '',
      reason: 'Lluvias',
      endDay: 45,
      nameFrom: null,
      dateFrom: null,
    });
  });
});
