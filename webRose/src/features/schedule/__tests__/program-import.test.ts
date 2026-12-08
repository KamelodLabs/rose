import { describe, expect, it } from 'vitest';
import { buildXlsx, STYLES, THEME, worksheet } from '@/shared/lib/__tests__/xlsx-fixture';
import { readPaintedBars } from '../lib/painted-bars';
import { previewOf, readProgramFile } from '../lib/program-import';
import { PROGRAM_NAME_MAX, saveTargetOf, suggestedProgramName } from '../model/import-state';
import { GREEN, paintedSheet, PURPLE, sampleProgram } from './program-fixture';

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
    expect(readPaintedBars(paintedSheet({ values: { E6: 'SEMANA 1', O6: 'SEMANA 2' } }))).toEqual({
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
