import { it, expect } from 'vitest';
import { revise, calendar, changeRequest, type Task } from '../app/operations/planning';
const a: Task = { id: 'a', name: 'Zapata', startDay: 1, durationDays: 3, after: [], owner: '' };
const b: Task = { ...a, id: 'b', name: 'Columna', after: ['a'], startDay: 4 };
it('moves dependent dates but never mutates the baseline or accepts a circular link', () => {
  const moved = revise([a, b], { ...a, startDay: 5 });
  expect(moved[1]?.startDay).toBe(8);
  expect(b.startDay).toBe(4);
  expect(() => revise([a, b], { ...a, after: ['b'] })).toThrow();
  expect(calendar('2028-02-28', 3)).toBe('2028-03-01');
});
it('derives a local date preview from an explicit Dosp request', () => {
  expect(changeRequest('Retrasa Zapata 2 días', [a, b])).toMatchObject({
    name: 'Zapata',
    startDay: 3,
  });
  expect(changeRequest('Adelanta Columna 1 día', [a, b])).toMatchObject({
    name: 'Columna',
    startDay: 3,
  });
});
