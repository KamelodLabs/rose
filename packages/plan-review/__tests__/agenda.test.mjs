import test from 'node:test';
import assert from 'node:assert/strict';
import { agreementKey, agreement, postponeDay } from '../agenda.ts';
test('delegates one occurrence only to active contributors and snoozes from the local day', () => {
  const item = {
    body: 'Revisar ejes',
    date: '2026-02-28',
    created: '2026-01-01T00:00:00Z',
    interval: 7,
  };
  assert.equal(postponeDay('2026-12-25', '2026-12-21', 7), '2027-01-01');
  const people = [
    { name: 'Ana', role: 'field' },
    { name: 'Luis', role: 'reader' },
    { name: 'Leo', role: 'reviewer', suspended: true },
  ];
  for (const name of ['Luis', 'Leo', 'Otro'])
    assert.equal(agreement(item, 'a', name, people), undefined);
  const record = agreement(item, 'a', 'Ana', people);
  assert.equal(record.events[0].note, item.body);
  assert.equal(record.due, item.date);
  assert.equal(record.id, agreementKey(item));
  assert.notEqual(record.id, agreementKey({ ...item, date: '2026-03-07' }));
  assert.equal(postponeDay(item.date, '2026-01-01'), '2026-03-01');
  assert.equal(postponeDay(item.date, '2026-12-31'), '2027-01-01');
});
