import { it, expect } from 'vitest';
import { preview, versions } from '../app/operations/vault';
it('treats markup and native models as stored only, not executable previews', () => {
  expect(preview('plano.dwg')).toBe('stored');
  expect(preview('unsafe.svg')).toBe('stored');
  expect(preview('x.MP4')).toBe('video');
  expect(preview('registro.XER')).toBe('text');
});
it('orders versions by name within folder rather than overwriting originals', () => {
  const rows = versions(
    'obra',
    [],
    [new File(['a'], 'obra.pdf'), new File(['b'], 'Obra.pdf')],
    'Dosp',
  );
  expect(rows.map((r) => r.version)).toEqual([1, 2]);
  expect(versions('obra', rows, [new File(['c'], 'Obra.pdf')], 'Sitio')[0]?.version).toBe(1);
});
