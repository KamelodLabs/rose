import test from 'node:test';
import assert from 'node:assert/strict';
import { authorize, checkMaintenance, maintenance } from '../index.ts';
test('only reads on consent, respects weekends and refreshes after changes', () => {
  let reads = 0;
  const task = {
    title: 'Losa',
    id: '1',
    resources: ['Grúa 1'],
    from: '2026-12-18',
    due: '2026-12-21',
    calendar: 5,
  };
  const load = () => {
    reads++;
    return [task];
  };
  const start = { log: [] };
  assert.equal(checkMaintenance(start, load), undefined);
  const allowed = authorize('grúa 1;2026-12-19;2026-12-21', start, '10:00');
  assert.equal(checkMaintenance(allowed, load)[0].matches[0].date, '2026-12-21');
  task.done = true;
  assert.equal(checkMaintenance(allowed, load)[0].matches.length, 0);
  const revoked = authorize('', allowed, '10:02');
  assert.equal(checkMaintenance(revoked, load), undefined);
  assert.equal(reads, 2);
  assert.equal(revoked.source, undefined);
  assert.equal(revoked.log.length, 2);
  assert.ok(maintenance('Grúa,2026-02-30').errors.length);
  assert.equal(authorize('A,2026-03-12,2026-03-01', start, '10:00'), start);
});

test('allows a unique accent variant but never guesses between machines', () => {
  const input = authorize('Grua,2026-12-21', { log: [] }, '11:00');
  const row = { id: '1', title: 'A', due: '2026-12-21', from: '2026-12-21', resources: ['Grúa'] };
  assert.equal(checkMaintenance(input, () => [row])[0].matches.length, 1);
  assert.match(
    checkMaintenance(input, () => [row, { ...row, id: '2', resources: ['Gruá'] }])[0].detail,
    /Varios equipos/,
  );
});
