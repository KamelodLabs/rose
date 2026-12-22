import test from 'node:test';
import assert from 'node:assert/strict';
import { budgetReview, budgetSummary, matchesBudget } from '../budget.ts';
test('keeps missing prices outside totals, distinguishes commitments and claims', () => {
  const rate = {
    taskId: 'a',
    quantity: 10,
    price: 50,
    original: 400,
    entries: [{ kind: 'Compromiso', amount: 520 }],
  };
  const rows = budgetReview(
    [{ id: 'a', rate, accepted: 12 }, { id: 'b' }],
    [
      { ...rate, quantity: 1, status: 'Aprobada' },
      { ...rate, quantity: 2, status: 'En revisión' },
      { ...rate, quantity: 5, status: 'Devuelta' },
    ],
  );
  assert.deepEqual(rows[0].value, {
    total: 500,
    left: 350,
    approved: 50,
    pending: 100,
    committed: 520,
    excess: 20,
    change: 100,
  });
  assert.equal(matchesBudget(rows[0], 'Sobre presupuesto'), true);
  assert.equal(matchesBudget(rows[1], 'Sin precio'), true);
  assert.match(budgetSummary(rows), /1 de 2/);
  assert.match(budgetSummary(rows.slice(1)), /Sin importe calculable/);
});
