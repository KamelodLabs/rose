import { outline, togglePhase } from '../index.ts';
import { compareRanges, displacement } from '../index.ts';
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

test('compares two saved ranges by identity without guessing legacy durations', () => {
  const a = { id: 'a', duration: 4, due: '2027-02-03' };
  const b = { id: 'b', due: '2027-02-01' };
  const diff = compareRanges(
    [a, b],
    [
      { ...b, duration: 7 },
      { ...a, duration: 2 },
      { id: 'c', due: '' },
    ],
  );
  assert.deepEqual(
    diff.map((r) => r.changed),
    [true, false, true],
  );
  assert.equal(displacement(diff[0].delta), 'Mismo fin');
  assert.equal(diff[2].before, undefined);
});

test('rolls up whole subtrees before pagination and keeps similarly named siblings independent', () => {
  const tasks = Array.from({ length: 67 }, (_, i) => ({
    ...row(String(i)),
    plan: { front: i === 66 ? 'Obras/ Sur' : 'Obra / Eje ' + ((i % 2) + 1) },
    done: i === 1,
    blocked: i === 2,
    due: i === 0 ? '' : '2027-02-01',
  }));
  const fold = togglePhase(new Set(), 'Obra');
  const result = outline(tasks, (r) => r.due, fold);
  assert.equal(result.length, 4);
  assert.deepEqual(result[0].phase, {
    path: 'Obra',
    name: 'Obra',
    depth: 0,
    total: 66,
    blocked: 1,
    finished: 1,
    first: '2027-02-01',
    last: '2027-02-01',
    undated: 1,
  });
  assert.equal(result[3].task.id, '66');
  assert.equal(outline(tasks, (r) => r.due, togglePhase(fold, 'Obra')).length, 72);
});

test('does not double book a crane on shared working days or count weekends as conflicts', async () => {
  const { resourceNames, resourceScan, conflicts, calendarBookings } = await import('../index.ts');
  const crane = {
    ...row('a'),
    from: '2026-12-18',
    due: '2026-12-21',
    calendar: 5,
    resources: resourceNames('Grúa 1, Grúa 1'),
  };
  const other = {
    ...crane,
    id: 'b',
    from: '2026-12-19',
    due: '2026-12-20',
    calendar: 7,
    resources: ['grúa 1'],
  };
  assert.equal(resourceScan([crane, other]).issues.length, 0);
  const delayed = { ...other, due: '2026-12-22' };
  assert.equal(resourceScan([crane, delayed]).issues.length, 1);
  assert.equal(conflicts(delayed, calendarBookings([crane]))[0].date, '2026-12-21');
  assert.equal(resourceScan([crane, { ...delayed, done: true }]).issues.length, 0);
});
