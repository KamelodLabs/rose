import { it, expect } from 'vitest';
import { answer } from '../app/answer';
import type { Workspace, RecordEntry } from '../app/journal';
const work: Workspace = {
  id: 'a',
  name: 'Obra',
  activities: [{ name: 'Cimentación', program: 'Torre', critical: false, underWay: false }],
  issues: [{ number: 1, status: 'open', title: 'Fuga', place: 'Este' }],
};
const records: RecordEntry[] = [
  {
    id: 'r',
    type: 'campo',
    title: 'Cimentación',
    body: 'terminado',
    at: '2026-10-20',
    progress: 80,
    activity: JSON.stringify(['Torre', 'Cimentación']),
  },
];
it('grounds answers in activities, reports and incident folios', () => {
  expect(answer('¿Cómo va la cimentacion?', work, records)?.text).toContain('80%');
  expect(answer('abre inc-001', work, records)?.link.href).toBe('/evidencia?incidencia=1');
  expect(answer('abre inc-002', work, records)?.text).toContain('No encuentro');
  expect(answer('quiero un informe', work, records)?.link.href).toBe('/resumen');
  expect(answer('registrar avance de cimentación', work, records)?.link.href).toContain(
    '/campo?actividad=',
  );
  expect(answer('estado de cimentacion', work, [])?.text).not.toContain('80%');
});
