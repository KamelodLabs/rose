import test from 'node:test';
import assert from 'node:assert/strict';
import { ready, inspect, review } from '../inspection.ts';
test('requires complete evidence of inspection and starts a fresh round after rejection', () => {
  const t = { kind: 'Inspección', checks: ['A', 'B'], events: [{ action: 'Abrir' }] };
  const mark = (index, result, why = '') => inspect(t, { index, result }, 'Ana', why);
  assert.equal(ready(t), false);
  assert.equal(mark(1, 'Falla'), undefined);
  t.events.push(mark(0, 'Cumple'), mark(1, 'Falla', 'Desnivel'));
  assert.equal(ready(t), false);
  t.events.push({ action: 'No conforme' });
  assert.equal(mark(1, 'Cumple'), undefined);
  t.events.push({ action: 'Reinspeccionar' });
  assert.equal(review(t)[0].result, undefined);
  t.events.push(mark(0, 'Cumple'), mark(1, 'No aplica', 'Sin acceso previsto'));
  assert.equal(ready(t), true);
  t.events.push({ action: 'Conforme' }, { action: 'Reabrir' });
  assert.equal(ready(t), false);
  assert.equal(ready({ ...t, checks: undefined }), true);
});

import { inspectionAnswer, inspectionSources } from '../inspection.ts';
test('answers with stable inspection sources in scope', () => {
  const row = {
    kind: 'Inspección',
    taskId: '1',
    id: 'a',
    owner: 'Ana',
    due: '2026-12-25',
    events: [{ action: 'Abrir', note: 'Revisar' }],
  };
  const items = [
    row,
    { ...row, id: 'b', taskId: '2' },
    { ...row, id: 'c', events: [...row.events, { action: 'Conforme', note: 'listo' }] },
  ];
  const result = inspectionAnswer(items, 'Inspecciones pendientes', '1');
  assert.deepEqual(result.inspectionIds, ['a']);
  assert.match(result.body, /En revisión/);
  assert.deepEqual(inspectionAnswer(items, 'Inspecciones').inspectionIds, ['a', 'b', 'c']);
});

test('uses cited inspections in order, excludes new rows and flags missing records', () => {
  const row = {
    kind: 'Inspección',
    id: 'a',
    events: [{ note: 'Acceso', date: '2026-12-21T07:00:00Z', author: 'Vera', action: 'Abrir' }],
  };
  const answer = inspectionSources([row, { ...row, id: 'other' }], ['missing', 'a']);
  assert.deepEqual(answer.inspectionIds, ['a']);
  assert.match(answer.body, /Vera/);
  assert.match(answer.body, /disponibles: 1/);
  assert.equal(inspectionSources([row]), undefined);
});
