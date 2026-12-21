import assert from 'node:assert/strict';
import test from 'node:test';
import { relocation } from '../filing.ts';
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
