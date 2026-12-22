import { describe, expect, it } from 'vitest';
import { formatPercent, formatPoints } from '../format';
import { fromFixture } from '../mock-api';

describe('format', () => {
  it('formats percentages with one decimal', () => {
    expect(formatPercent(63.7)).toBe('63.7%');
    expect(formatPercent(100)).toBe('100.0%');
  });

  it('signs percentage points', () => {
    expect(formatPoints(-3.5)).toBe('-3.5 pp');
    expect(formatPoints(2.5)).toBe('+2.5 pp');
    expect(formatPoints(0)).toBe('0.0 pp');
  });
});

describe('fromFixture', () => {
  it('resolves an independent copy so callers cannot mutate the fixture', async () => {
    const fixture = [{ id: 'a', tags: ['x'] }];
    const copy = await fromFixture(fixture);

    expect(copy).toEqual(fixture);
    copy[0]?.tags.push('y');
    expect(fixture[0]?.tags).toEqual(['x']);
  });
});
