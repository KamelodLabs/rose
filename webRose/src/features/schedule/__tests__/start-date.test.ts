import { describe, expect, it } from 'vitest';
import { createSheet, type SheetCell } from '@/shared/lib/xlsx';
import { dateOf, readStartDate } from '../lib/start-date';

/** 2027-01-04 as Excel stores it. */
const SERIAL = 46391;

function sheet(cells: Record<string, SheetCell['value']>) {
  return createSheet(
    'Hoja1',
    Object.entries(cells).map(([reference, value]) => {
      const [, letter = 'A', row = '1'] = /^([A-Z])(\d+)$/.exec(reference) ?? [];
      return { row: Number(row), col: letter.charCodeAt(0) - 64, value, fill: null };
    }),
  );
}

describe('dateOf', () => {
  it('reads Excel serials of this century and dates written out', () => {
    expect(dateOf(SERIAL)).toBe('2027-01-04');
    expect(dateOf(SERIAL + 0.5)).toBe('2027-01-04');
    expect(dateOf('2027-01-04')).toBe('2027-01-04');
    // Day first, as in Mexico.
    expect(dateOf('4/1/2027')).toBe('2027-01-04');
    expect(dateOf('04.01.27')).toBe('2027-01-04');
    expect(dateOf(' 4 de Enero del 2027 ')).toBe('2027-01-04');
    expect(dateOf('15 de septiembre de 2027')).toBe('2027-09-15');
  });

  it('reads nothing that is not a date', () => {
    expect(dateOf(1500)).toBeNull();
    expect(dateOf(80000)).toBeNull();
    expect(dateOf('31/2/2027')).toBeNull();
    expect(dateOf('4 de brumario de 2027')).toBeNull();
    expect(dateOf('mañana')).toBeNull();
    expect(dateOf(null)).toBeNull();
  });
});

describe('readStartDate', () => {
  it('takes the date beside, after or under its label, and says which cell it read', () => {
    expect(readStartDate(sheet({ B3: 'FECHA DE INICIO:', E3: SERIAL }))).toEqual({
      startsOn: '2027-01-04',
      warning: {
        level: 'info',
        code: 'start-date',
        cell: 'E3',
        message: 'La fecha de inicio, 4 ene 2027, se tomó de esta celda.',
      },
    });
    expect(readStartDate(sheet({ B3: 'Inicio de obra: 4 de enero de 2027' }))?.warning.cell).toBe(
      'B3',
    );
    expect(readStartDate(sheet({ B3: 'INICIO DE LOS TRABAJOS', B4: '04/01/2027' }))).toEqual(
      expect.objectContaining({ startsOn: '2027-01-04' }),
    );
    expect(readStartDate(sheet({ B3: 'Fecha inicio de la obra', C3: '2027-01-04' }))).toEqual(
      expect.objectContaining({ startsOn: '2027-01-04' }),
    );
  });

  it('reads no date when the sheet does not say the program’s start', () => {
    // A bare INICIO heads a column of start days, not the program's start.
    expect(readStartDate(sheet({ B3: 'INICIO', C3: SERIAL }))).toBeNull();
    expect(readStartDate(sheet({ B3: 'FECHA DE INICIO:', C3: 'por definir' }))).toBeNull();
    expect(readStartDate(sheet({ B3: 'Programa de obra' }))).toBeNull();
  });
});
