import { it, expect } from 'vitest';
import { calculate, reviseDates } from '@/features/continuity';

it('reschedules a reverse ordered 5000 activity chain and detects a closing cycle', () => {
  const rows = Array.from({ length: 5000 }, (_, i) => ({
    id: 'activity-' + i,
    title: 'Colado ' + i,
    due: '2026-10-12',
    blocked: false,
    after: i ? ['activity-' + (i - 1)] : [],
  })).reverse();
  const first = rows.at(-1)!;
  const result = reviseDates(rows, first);
  expect(result[0]!.due > first.due).toBe(true);
  expect(calculate(result).critical.size).toBe(rows.length);
  expect(() => reviseDates(rows, { ...first, after: [rows[0]!.id] })).toThrow(/circular/);
});
