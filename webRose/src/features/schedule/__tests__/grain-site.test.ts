import { describe, expect, it } from 'vitest';
import { inkAt, type Ink } from '@/shared/lib/grain-ink';
import {
  craneCount,
  craneFor,
  drawSite,
  LANDS,
  liftSeconds,
  liftsFor,
  siteLayout,
  type BarPlace,
  type SiteFrame,
} from '../lib/grain-site';

const [WIDE, TALL] = [1000, 256];

function frameOf(overrides: Partial<SiteFrame> = {}): SiteFrame {
  return {
    layout: siteLayout(WIDE, TALL),
    lifts: [null, null],
    sheet: null,
    pull: { x: 0, y: 0, strength: 0 },
    half: 5,
    time: 0,
    ...overrides,
  };
}

/** The rows of column `x` where the steel is solid: the trolley's and the hook's. */
function solidRows(ink: Ink, x: number): number[] {
  return Array.from({ length: ink.rows }, (_, y) => y).filter(
    (y) => (inkAt(ink, x, y)?.cover ?? 0) >= 0.99,
  );
}

describe('siteLayout', () => {
  it('stands two cranes at the ends of a wide stage, jibs past the middle at two heights', () => {
    const layout = siteLayout(WIDE, TALL);
    const [left, right] = layout.cranes;
    if (!left || !right) throw new Error('two cranes expected');
    const middle = (layout.x0 + layout.x1) / 2;
    expect(left.tip).toBeGreaterThan(middle);
    expect(right.tip).toBeLessThan(middle);
    expect(left.top).toBeGreaterThan(right.top);
    // They sling their loads clear of the bars, and the bars keep below the lower jib.
    expect(left.pickup).toBeLessThan(layout.x0);
    expect(right.pickup).toBeGreaterThan(layout.x1);
    expect(layout.y0).toBeGreaterThan(left.top + 20);
    expect(layout.y1).toBeLessThan(layout.ground);
  });

  it('stands one crane at the right of a narrow stage, its jib over all of it', () => {
    expect(craneCount(360)).toBe(1);
    const layout = siteLayout(360, 192);
    expect(layout.cranes).toHaveLength(1);
    expect(layout.cranes[0]?.tip).toBeLessThan(layout.x0);
    expect(craneFor(layout, 300)).toBe(0);
  });
});

describe('liftsFor', () => {
  it('gives each crane the bars on its side, one after another', () => {
    const lifts = liftsFor([0.1, 0.3, 0.7, 0.9], 2);
    expect(lifts.map((lift) => lift.crane)).toEqual([0, 0, 1, 1]);
    expect((lifts[1]?.start ?? 0) - (lifts[0]?.start ?? 0)).toBe(liftSeconds(2));
    expect(liftsFor([0.1, 0.9], 1).map((lift) => lift.crane)).toEqual([0, 0]);
  });
});

describe('drawSite', () => {
  const layout = siteLayout(WIDE, TALL);
  const right = layout.cranes[1];
  if (!right) throw new Error('two cranes expected');
  const bar: BarPlace = { left: 600, right: 760, middle: 180, half: 5, critical: true };

  it('hangs each hook by its crane’s pickup while it waits', () => {
    const ink = drawSite(frameOf(), WIDE, TALL);
    const hook = solidRows(ink, right.pickup).filter((y) => y > right.top + 4);
    expect(hook.length).toBeGreaterThan(0);
    expect(Math.min(...hook)).toBeLessThanOrEqual(right.top + 12);
  });

  it('carries a beam out along the jib and sets it in its row', () => {
    const running = drawSite(frameOf({ lifts: [null, { bar, t: 0.5 }] }), WIDE, TALL);
    // Half way out, turning square to the view: Racing steel under the jib.
    const carried = Array.from({ length: 40 }, (_, k) =>
      inkAt(running, 640 + k * 4, right.top + 22),
    );
    expect(carried.some((paint) => paint?.hue === 'racing')).toBe(true);

    const landing = drawSite(frameOf({ lifts: [null, { bar, t: LANDS - 0.01 }] }), WIDE, TALL);
    expect(inkAt(landing, 680, bar.middle)?.hue).toBe('racing');
  });

  it('brings the nearest hook down to a file dragged over the stage', () => {
    const pull = { x: 700, y: 170, strength: 1 };
    const ink = drawSite(frameOf({ pull }), WIDE, TALL);
    expect(solidRows(ink, 700)).toContain(158);
    // The other crane's hook stays by its mast.
    const left = layout.cranes[0];
    if (!left) throw new Error('two cranes expected');
    expect(solidRows(ink, left.pickup).some((y) => y > left.top + 4)).toBe(true);
  });

  it('hoists the file read from where it was dropped up under the jib', () => {
    const from = { x: 700, y: 170 };
    const lowest = (ink: Ink) => Math.max(...solidRows(ink, 700));
    // Each drawing reuses the last one's layer: read it before the next.
    const dropped = lowest(drawSite(frameOf({ sheet: { crane: 1, t: 0, from } }), WIDE, TALL));
    const hoisted = drawSite(frameOf({ sheet: { crane: 1, t: 2, from } }), WIDE, TALL);
    expect(dropped).toBeGreaterThan(lowest(hoisted));
    // Up under the jib: the hook's block, round ten pixels below it, ends a pixel lower.
    expect(lowest(hoisted)).toBe(right.top + 11);
    // The sheet hangs under it, its grid of cells in Glacial.
    const cells = Array.from({ length: 30 }, (_, y) => inkAt(hoisted, 696, right.top + 16 + y));
    expect(cells.some((paint) => paint?.hue === 'glacial')).toBe(true);
  });
});
