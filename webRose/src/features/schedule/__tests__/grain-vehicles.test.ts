import { describe, expect, it } from 'vitest';
import { inkAt, inkOf, type Ink } from '@/shared/lib/grain-ink';
import { siteLayout } from '../lib/grain-site';
import {
  armAt,
  drawVehicles,
  laneHeight,
  MIXER_SECONDS,
  mixerPose,
  yardOf,
} from '@/shared/lib/grain-vehicles';

const [WIDE, TALL] = [1000, 256];

/** How many grains of the lane, from `x0` to `x1` just over the ground, carry ink. */
function inked(ink: Ink, ground: number, [x0, x1]: readonly [number, number]): number {
  let count = 0;
  for (let y = ground - laneHeight(ink.columns); y < ground; y += 1) {
    for (let x = x0; x < x1; x += 1) if ((inkAt(ink, x, y)?.cover ?? 0) > 0) count += 1;
  }
  return count;
}

describe('the site’s machines', () => {
  it('keep a lane under the bars, taller on a wide stage where they are drawn larger', () => {
    const layout = siteLayout(WIDE, TALL);
    expect(layout.ground - layout.y1).toBeGreaterThanOrEqual(laneHeight(WIDE));
    expect(laneHeight(WIDE)).toBeGreaterThan(laneHeight(360));
  });

  it('back the mixer in to its stop, pour there, drive off, and stay away a while', () => {
    const yard = yardOf({ ground: 200, x0: 100, x1: 900 }, WIDE);
    expect(mixerPose(yard, 0)).toMatchObject({ x: yard.exit, moving: true });
    expect(mixerPose(yard, MIXER_SECONDS * 0.36)).toMatchObject({
      x: yard.stop,
      moving: false,
      chute: 1,
      pour: 1,
    });
    const leaving = mixerPose(yard, MIXER_SECONDS * 0.65);
    expect(leaving?.moving).toBe(true);
    expect(leaving?.x).toBeGreaterThan(yard.stop);
    expect(mixerPose(yard, MIXER_SECONDS * 0.85)).toBeNull();
    // Held still, it stands at its stop with its chute down, not pouring.
    expect(mixerPose(yard, 5, true)).toMatchObject({ x: yard.stop, chute: 1, pour: 0 });
  });

  it('dig in a loop: the arm ends each dig where it started', () => {
    const [start, end] = [armAt(0), armAt(1)];
    start.forEach((angle, joint) => expect(end[joint]).toBeCloseTo(angle, 6));
    // Half way it is still moving, not snapped to a key pose.
    expect(armAt(0.3)).not.toEqual(armAt(0.22));
  });

  it('draw the excavator at the start of the bars and the parked truck at its stop', () => {
    const layout = siteLayout(WIDE, TALL);
    const yard = yardOf(layout, WIDE);
    const ink = inkOf(WIDE, TALL);
    drawVehicles(ink, yard, 0, true);

    expect(inked(ink, yard.ground, [yard.excavator, yard.excavator + 40])).toBeGreaterThan(0);
    expect(inked(ink, yard.ground, [yard.stop, yard.stop + 40])).toBeGreaterThan(0);
    // Away from both, the lane is bare.
    expect(inked(ink, yard.ground, [yard.stop + 200, yard.stop + 240])).toBe(0);
  });
});
