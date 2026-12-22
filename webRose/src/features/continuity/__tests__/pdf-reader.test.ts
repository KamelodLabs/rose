import { it, expect } from 'vitest';
import { scaleToFit } from '../pdf-reader';
it('limita el tamaño del lienzo para planos altos y páginas ampliadas', () => {
  expect(scaleToFit(700, 400, 1)).toBe(2);
  expect(scaleToFit(50, 40000, 4) * 40000).toBeLessThanOrEqual(8192);
  expect(scaleToFit(5000, 5000, 4) ** 2 * 25000000).toBeLessThanOrEqual(10000000);
});
