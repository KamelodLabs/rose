import assert from 'node:assert/strict';
import test from 'node:test';
import { relocation, fileCitations, evidenceLabel } from '../filing.ts';
test('moves whole series plus selected field evidence and rejects stale or conflicting batches', () => {
  const first = {
    name: 'obra.csv',
    folder: 'A',
    version: 1,
    data: 'first',
    filing: [{ tags: 'día' }],
  };
  const second = { ...first, version: 2, data: 'second' };
  const photo = { name: 'captura.jpg', folder: 'A', data: 'capture' };
  const other = { name: 'obra.csv', folder: 'A', taskId: 'other' };
  const site = { documents: [first, second, other], reports: [{ id: 'acta', files: [photo] }] };
  const selected = new Set([second, photo]);
  const plan = relocation(site, selected, ' B ');
  assert.equal(plan.count, 3);
  const next = plan.apply();
  assert.equal(next.documents[0].filing[0].tags, 'día');
  assert.equal(next.documents[1].data, 'second');
  assert.equal(next.documents[2], other);
  assert.equal(next.reports[0].files[0].folder, 'B');
  assert.equal(next.reports[0].id, 'acta');
  assert.equal(photo.folder, 'A');
  assert.throws(() => relocation(next, selected, 'C').apply(), /selección/);
  const duplicate = { ...first, folder: 'B' };
  site.documents.push(duplicate);
  assert.throws(() => relocation(site, selected, 'B').apply(), /otra serie/);
  selected.add(duplicate);
  assert.throws(() => relocation(site, selected, 'C').apply(), /otra serie/);
});

test('groups repeated questions per report, preserving distinct turns and legacy links', () => {
  const turn = { prompt: 'Avance', created: '2026-01-02', reportId: 'a', sourceIds: ['a', 'b'] };
  const lookup = fileCitations([
    turn,
    { ...turn, created: '2026-01-03' },
    { prompt: 'Origen', created: '2025-12-01', reference: 'old' },
    { prompt: 'Otro', created: '2026-02-01', sourceIds: ['b'] },
  ]);
  const first = { prompt: 'Avance', dates: ['2026-01-03', '2026-01-02'] };
  assert.deepEqual(lookup('a', 'old'), [first, { prompt: 'Origen', dates: ['2025-12-01'] }]);
  assert.deepEqual(lookup('b'), [first, { prompt: 'Otro', dates: ['2026-02-01'] }]);
  assert.deepEqual(lookup('c'), []);
});

test('labels camera photos by activity and position while preserving original filenames', () => {
  const a = { name: '137613e4-eb55-46c1-a3d5-881c797f140d.jpg', image: true };
  const b = { ...a, name: 'planta.jpg' };
  const files = [b, { name: 'obs.pdf', image: false }, a];
  assert.equal(evidenceLabel(a, 'Colado', files), 'Foto de Colado · 2 de 2');
  assert.equal(evidenceLabel(b, 'Colado', files), 'planta.jpg');
  assert.equal(evidenceLabel(a, 'Acero'), 'Foto de Acero');
  assert.equal(evidenceLabel(a), a.name);
});
