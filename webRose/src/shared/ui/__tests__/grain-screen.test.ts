import { describe, expect, it } from 'vitest';
import { RAMP, rampShare, SCREENS, screenAlpha } from '../grain-screen';

/** The grains of a screen's 8 x 8 tile that it lets through, as "x,y". */
function opaque(share: number): Set<string> {
  const grains = new Set<string>();
  for (let y = 0; y < 8; y += 1) {
    for (let x = 0; x < 8; x += 1) if (screenAlpha(x, y, share) === 255) grains.add(`${x},${y}`);
  }
  return grains;
}

/** How many of a column's eight grains, one Bayer period down, a ramp of `columns` lights. */
function litDown(x: number, columns: number): number {
  let lit = 0;
  for (let y = 0; y < 8; y += 1) if (screenAlpha(x, y, rampShare(x, columns)) === 255) lit += 1;
  return lit;
}

describe('grain screens', () => {
  it.each(Object.entries(SCREENS))('lets its share of the grain through (%s)', (_name, share) => {
    expect(opaque(share).size / 64).toBeCloseTo(share, 1);
  });

  it('only ever lets a grain through whole or not at all', () => {
    const values = new Set<number>();
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < 8; x += 1) values.add(screenAlpha(x, y, SCREENS.dense));
    }

    expect([...values].sort((a, b) => a - b)).toEqual([0, 255]);
  });

  it('keeps every grain of the sparse screen in the dense one, like the orb’s dither', () => {
    const dense = opaque(SCREENS.dense);
    for (const grain of opaque(SCREENS.sparse)) expect(dense.has(grain)).toBe(true);
  });
});

describe('label ramp', () => {
  it('rises from none at the label’s start to all of it at its end', () => {
    expect(rampShare(0, 130)).toBe(0);
    expect(rampShare(129, 130)).toBe(1);
    const shares = Array.from({ length: 130 }, (_, x) => rampShare(x, 130));
    shares
      .slice(1)
      .forEach((share, index) => expect(share).toBeGreaterThanOrEqual(shares[index] ?? 0));
  });

  it('leaves the start of a label in its own colour, mixes in the middle and ends in Glacial', () => {
    const columns = 120;
    expect(litDown(0, columns)).toBe(0);
    expect(litDown(Math.floor(columns * RAMP.from) - 1, columns)).toBe(0);
    const middle = litDown(Math.round((columns * (RAMP.from + RAMP.to)) / 2), columns);
    expect(middle).toBeGreaterThan(0);
    expect(middle).toBeLessThan(8);
    expect(litDown(columns - 1, columns)).toBe(8);
  });
});
