import { it, expect } from 'vitest';
import { inspect, commitBatch, csv } from '../app/operations/handoff';
import { readEntries } from '../app/journal';
const data = {
  source: 'duspine-mobile',
  version: 1,
  project: 'Central',
  tasks: [{ title: 'Losa', owner: 'Ana', due: '', blocked: true }],
  visits: [{ title: 'Losa', note: 'Acceso', date: '2027-01-02T00:00:00.000Z' }],
  reports: [
    {
      title: 'Losa',
      note: 'Registro',
      date: '2027-01-03T00:00:00.000Z',
      quantity: '1,5',
      unit: 'm³',
      blocked: false,
      files: ['Foto.jpg'],
    },
  ],
};
it('keeps quantities and visits without inventing progress or duplicating a reimport', () => {
  const raw = JSON.stringify(data);
  const batch = inspect(raw, []);
  expect(batch.rows).toHaveLength(3);
  expect(readEntries('handoff')).toHaveLength(0);
  commitBatch('handoff', batch.rows);
  expect(readEntries('handoff').find((r) => r.body.includes('Foto.jpg'))).toMatchObject({
    title: 'Reporte móvil · Losa',
    type: 'campo',
  });
  expect(readEntries('handoff').every((r) => r.progress === undefined)).toBe(true);
  expect(() => commitBatch('handoff', batch.rows)).toThrow();
  const again = inspect(raw, readEntries('handoff'));
  expect(again.rows).toHaveLength(0);
  expect(again.skipped).toHaveLength(3);
  expect(inspect(raw.replace('Acceso', 'Puerta'), readEntries('handoff')).skipped.join()).toContain(
    'Conflicto',
  );
});
it.each(['incidencia', 'evidencia'])(
  'keeps %s totals separate from progress and preserves field notes',
  (unit) => {
    const record = { ...data.reports[0], quantity: '1', unit, note: 'Losa sin protección' };
    const raw = JSON.stringify({ ...data, reports: [record] });
    const batch = inspect(raw, []);
    commitBatch(unit, batch.rows);
    const saved = readEntries(unit).find((r) => r.body.includes('Losa sin protección'));
    expect(saved?.title.toLowerCase()).toBe(unit + ' móvil · losa');
    expect(saved?.body).toContain('1 ' + unit);
    expect(saved?.progress).toBeUndefined();
    expect(inspect(raw, readEntries(unit)).rows).toHaveLength(0);
  },
);
it('rejects malformed mobile data instead of importing a partial batch', () => {
  expect(() => inspect(JSON.stringify({ ...data, reports: [{}] }), [])).toThrow(/Reporte/);
  expect(() => inspect(JSON.stringify({ ...data, version: 2 }), [])).toThrow();
  expect(() => inspect(JSON.stringify(data).replace('2027-01-02', '2027-02-30'), [])).toThrow();
});
it('exports due dates for the mobile parser and rejects unsafe or ambiguous names', () => {
  const task = {
    id: '1',
    after: [],
    owner: '',
    name: 'Concreto, planta baja',
    startDay: 2,
    durationDays: 3,
  };
  expect(csv('2027-01-01', [task])).toBe('Tarea;Fecha\nConcreto, planta baja;2027-01-04');
  expect(() => csv('2027-01-01', [task, task])).toThrow();
  expect(() => csv('2027-01-01', [{ ...task, name: '=1+2' }])).toThrow();
});
