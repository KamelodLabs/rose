import { expect, it } from 'vitest';
import { csvSheet } from '../csv-sheet';
const read = (value: string) => csvSheet(new TextEncoder().encode(value));
it('conserva decimales regionales, códigos y texto multilínea', () => {
  const s = read('\ufeffClave;Precio;Detalle\r\n001;3,20;"A; ""B""\r\nC"\r\n;;=1+1');
  expect(s.cell(2, 1)?.value).toBe('001');
  expect(s.cell(2, 2)?.value).toBe('3,20');
  expect(s.cell(2, 3)?.value).toBe('A; "B"\nC');
  expect(s.cell(3, 3)?.value).toBe('=1+1');
});
it('respeta posiciones y rechaza comillas abiertas', () => {
  expect(read('x,y,z\n,,3').cell(2, 3)?.value).toBe('3');
  expect(read('x\ty\n1\t2').cell(2, 2)?.value).toBe('2');
  expect(() => read('x,y\n"abc')).toThrow();
});
