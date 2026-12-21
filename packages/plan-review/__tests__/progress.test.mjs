import test from 'node:test';
import assert from 'node:assert/strict';
import { compareProgress, planAnswer } from '../progress.ts';
test('evaluates decisions at cutoff without adding percentages, future work or incompatible units', () => {
  const approved = { status: 'Aprobado', date: '2026-12-19' };
  const record = { date: '2026-12-18', unit: '%', quantity: '10', reviews: [approved] };
  const project = {
    tasks: [{ id: 'a', plan: { unit: '%', quantity: 100 } }, { id: 'b' }],
    reports: [
      record,
      {
        ...record,
        quantity: '35',
        date: '2026-12-19',
        reviews: [{ status: 'Observado', date: '2026-12-21' }, approved],
      },
      { ...record, date: '2026-12-20', unit: 'kg', quantity: '50' },
    ],
  };
  const at = (day) =>
    compareProgress(project, day, { task: (t) => t.id, source: () => 'a', planned: () => 50 });
  assert.equal(at('2026-12-18')[0].actual, null);
  const answer = planAnswer(at('2026-12-20'), '2026-12-20');
  assert.deepEqual(answer.sources, [project.reports[1]]);
  assert.match(answer.body, /-15 pp/);
  assert.equal(at('2026-12-20')[0].delta, -15);
  assert.equal(at('2026-12-21')[0].actual, 10);
  assert.equal(at('2026-12-21')[1].delta, null);
});
