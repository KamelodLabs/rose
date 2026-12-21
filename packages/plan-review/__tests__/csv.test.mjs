import test from 'node:test';
import assert from 'node:assert/strict';
import { readCsv } from '../csv.ts';
const read = (text) => readCsv(new TextEncoder().encode(text));
test('keeps coordinates, quoted decimals, newlines and formulas as plain text', () => {
  const table = read('Eje;Medida;Nota\r\nB;;"Inicio\nFinal"\r\nC;"4,25";=2+3');
  assert.equal(table.separator, 'Punto y coma');
  assert.deepEqual(
    table.cells.slice(-4).map((c) => [c.row, c.col, c.value]),
    [
      [2, 3, 'Inicio\nFinal'],
      [3, 1, 'C'],
      [3, 2, '4,25'],
      [3, 3, '=2+3'],
    ],
  );
  assert.throws(() => read('a,b\n"broken'));
});
