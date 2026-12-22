import { sheetCitation } from '../sheet-citation';
import { readWorkbook } from '@/shared/lib/xlsx';
import { it, expect } from 'vitest';
import { utils, write } from 'xlsx';
import { legacySheet } from '../legacy-sheet';
it('lee valores BIFF8, omite hojas ocultas y conserva códigos de texto', () => {
  const book = utils.book_new();
  utils.book_append_sheet(
    book,
    utils.aoa_to_sheet([
      ['Código', 'Partida'],
      ['003', 'Acero'],
      [null, 35],
    ]),
    'Costos',
  );
  utils.book_append_sheet(book, utils.aoa_to_sheet([['Privado']]), 'Auxiliar');
  utils.book_set_sheet_visibility(book, 1, 1);
  const result = legacySheet(new Uint8Array(write(book, { bookType: 'biff8', type: 'array' })));
  expect(result.map((s) => s.name)).toEqual(['Costos']);
  expect(result[0]?.cells.map((c) => c.value)).toEqual(['Código', 'Partida', '003', 'Acero', 35]);
});
it('rechaza texto con extensión XLS', () => {
  expect(() => legacySheet(new TextEncoder().encode('A,B'))).toThrow();
});

it('cita la misma fila sin cruzar datos ni buscar en hojas ocultas', () => {
  const book = utils.book_new();
  utils.book_append_sheet(book, utils.aoa_to_sheet([['Secreto']]), 'Auxiliar');
  utils.book_append_sheet(
    book,
    utils.aoa_to_sheet([
      ['Acero', 12],
      ['Cimbra', 35],
    ]),
    'Costos',
  );
  utils.book_set_sheet_visibility(book, 0, 1);
  const bytes = new Uint8Array(write(book, { bookType: 'xlsx', type: 'array' }));
  const { sheets } = readWorkbook(bytes, true);
  expect(sheets.map((s) => s.name)).toEqual(['Costos']);
  expect(sheetCitation(sheets, ['acero', '35'])).toBeUndefined();
  expect(sheetCitation(sheets, ['cimbra', '35'])).toMatchObject({
    title: 'Costos · Fila 2',
    location: { sheet: 0, row: 2, col: 1 },
  });
});
