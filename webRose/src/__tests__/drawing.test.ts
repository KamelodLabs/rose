import { expect, it } from 'vitest';
import { drawing, dwg } from '@/features/continuity';
const file = (text: string) => btoa('0\nSECTION\n2\nENTITIES\n' + text + '0\nENDSEC\n0\nEOF\n');
const line = '0\nLINE\n8\nEjes\n10\n0\n20\n1\n11\n10\n21\n5\n';
it('renders planar primitives by layer and discloses omitted geometry', () => {
  const plan = drawing(
    file(line + '0\nCIRCLE\n8\nPilares\n10\n2\n20\n3\n40\n1\n0\nINSERT\n2\nExterior\n'),
  );
  expect(plan.layers).toEqual(['Ejes', 'Pilares']);
  expect(plan.items[0]?.path).toBe('M0,-1L10,-5');
  expect(plan.skipped).toBe(1);
  expect(plan.frame).toBe('-0.5 -5.5 11 5');
});
it('skips bulges instead of drawing straight shortcuts and rejects malformed coordinates', () => {
  const poly = '0\nLWPOLYLINE\n90\n2\n10\n0\n20\n0\n10\n5\n20\n9\n';
  expect(drawing(file(poly)).items).toHaveLength(1);
  expect(() => drawing(file(poly + '42\n1\n'))).toThrow();
  expect(() => drawing(file(line.replace('11\n10', '11\nInfinity')))).toThrow();
});
it('does not advertise a thumbnail based on a signature alone', () => {
  expect(dwg(btoa('AC1032\x89PNG\r\n\x1a\n'))?.preview).toBeUndefined();
  expect(dwg(btoa('garbage'))).toBeUndefined();
});

it('does not present a truncated plan as valid geometry', () => {
  expect(() => drawing(btoa('0\nSECTION\n2\nENTITIES\n' + line + '0\nENDSEC\n'))).toThrow(
    /incompleto/,
  );
});
