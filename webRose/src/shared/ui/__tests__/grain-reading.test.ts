import { describe, expect, it } from 'vitest';
import { lensFrame, lensSway, NO_READING, type LensPath } from '../grain-reading';

const path: LensPath = { at: [0.1, -0.5], sway: 0.4, size: 2.6 };

describe('lensFrame', () => {
  it('sways the magnifier either way along its path, on the page clock', () => {
    const samples = Array.from({ length: 53 }, (_, step) => lensFrame(step / 10, path).lens[0]);

    expect(Math.min(...samples)).toBeCloseTo(path.at[0] - path.sway, 1);
    expect(Math.max(...samples)).toBeCloseTo(path.at[0] + path.sway, 1);
    expect(lensFrame(0, path).lens[0]).toBeCloseTo(path.at[0]);
    expect(lensSway(0)).toBe(0);
  });

  it('keeps the magnifier near its line and at its size', () => {
    const frame = lensFrame(1.3, path);

    expect(Math.abs(frame.lens[1] - path.at[1])).toBeLessThanOrEqual(0.04);
    expect(frame.size).toBe(path.size);
    expect(frame.amount).toBe(1);
  });

  it('sinks along a line that sags under the orb', () => {
    const dipped: LensPath = { ...path, at: [0, -1.4], dip: { depth: 0.3, width: 1.7 } };
    const heights = Array.from({ length: 53 }, (_, step) => {
      const { lens } = lensFrame(step / 10, dipped);
      const bob = lensFrame(step / 10, { ...dipped, dip: undefined }).lens[1];
      return { x: lens[0], sink: bob - lens[1] };
    });
    const middle = heights.reduce((a, b) => (Math.abs(b.x) < Math.abs(a.x) ? b : a));
    const end = heights.reduce((a, b) => (Math.abs(b.x) > Math.abs(a.x) ? b : a));

    expect(middle.sink).toBeCloseTo(0.3, 1);
    expect(end.sink).toBeLessThan(middle.sink);
  });

  it('draws none for the orb itself', () => {
    expect(NO_READING.amount).toBe(0);
  });
});
