import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  batch,
  controls,
  begin,
  program,
  advanceAudit,
  findings,
  stale,
  validAudit,
  asksReview,
} from '../index.ts';
const row = (id, after = []) => ({
  id,
  title: id,
  after,
  due: '2027-01-01',
  owner: 'Ana',
  blocked: false,
});
const rows = [
  { ...row('a'), blocked: true },
  row('b', ['a']),
  row('c', ['a']),
  { ...row('d', ['b', 'c']), owner: '' },
  { ...row('e', ['a']), done: true },
];
const p = program(rows, '2026-12-21');
test('resumes a diamond graph without double counting and ignores completed work', () => {
  const first = advanceAudit(p, begin(p), 1);
  assert.deepEqual(first.counts, [3]);
  const last = advanceAudit(p, JSON.parse(JSON.stringify(first)));
  assert.deepEqual(
    findings(p, last).map((f) => f.row.id),
    ['a', 'd'],
  );
  assert.equal(findings(p, advanceAudit(p, begin(p, 'delays'))).length, 1);
  assert.equal(stale(program(rows, '2026-12-22'), first), true);
  assert.equal(stale(program(rows.slice(1), p.date), first), true);
  assert.equal(validAudit({ ...last, counts: ['0'] }), false);
  assert.equal(asksReview('Revisa los riesgos del programa'), true);
  assert.equal(asksReview('Revisa el informe'), false);
});

test('hands a paused web review to the phone and completes from its last checkpoint', async () => {
  const running = controls(p, begin(p), 'review', 'web')[0].change();
  const partial = advanceAudit(p, running.audit, 2);
  const paused = controls(p, partial, 'confirmed', 'web')[0].change();
  const resume = controls(
    p,
    JSON.parse(JSON.stringify(paused.audit)),
    paused.status,
    'mobile',
  )[0].change();
  assert.equal(resume.audit.device, 'mobile');
  assert.equal(resume.audit.counts.length, 2);
  const done = await new Promise((save) => batch(p, resume.audit, save));
  assert.equal(done.status, 'done');
  assert.deepEqual(done.audit.counts, [3, -1, -1, 0, -1]);
});

test('recognizes a baseline slip and invalidates the old result after rebasing', () => {
  const site = program([{ ...row('bridge'), baseline: '2026-12-25' }], p.date);
  const audit = advanceAudit(site, begin(site));
  assert.equal(findings(site, audit)[0].detail, 'Fuera de línea base');
  const revised = program([{ ...row('bridge'), baseline: '2027-01-01' }], p.date);
  assert.equal(stale(revised, audit), true);
  assert.deepEqual(findings(revised, audit), []);
});
