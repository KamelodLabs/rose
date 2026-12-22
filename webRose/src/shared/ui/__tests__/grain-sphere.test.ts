import { describe, expect, it } from 'vitest';
import { dropStep, restingBottom, turning } from '../grain-sphere';

describe('turning', () => {
  it('turns the ball once, easing in and out', () => {
    expect(turning(0).turns).toBe(0);
    expect(turning(0.5).turns).toBeCloseTo(0.5);
    expect(turning(1).turns).toBe(1);
    // Slow at either end, quick in the middle.
    expect(turning(0.1).turns).toBeLessThan(0.1);
    expect(turning(0.9).turns).toBeGreaterThan(0.9);
  });

  it('shows the relief most mid-turn and settles it back', () => {
    expect(turning(0).rough).toBe(1);
    expect(turning(0.5).rough).toBeGreaterThan(turning(0.2).rough);
    expect(turning(1).rough).toBeCloseTo(1);
    // Past the end it stays settled.
    expect(turning(3)).toEqual(turning(1));
  });
});

describe('dropStep', () => {
  it('drops a heavy ball past its rest under its weight, then settles it there', () => {
    let lift = 0.45;
    let fall = 0;
    let lowest = lift;
    for (let frame = 0; frame < 180; frame += 1) {
      [lift, fall] = dropStep(lift, fall, -0.25, 1 / 60);
      lowest = Math.min(lowest, lift);
    }

    // It overshoots its rest a little before it comes back...
    expect(lowest).toBeLessThan(-0.28);
    expect(lowest).toBeGreaterThan(-0.5);
    // ...and has settled there after three seconds.
    expect(lift).toBeCloseTo(-0.25, 2);
    expect(Math.abs(fall)).toBeLessThan(0.01);
  });
});

describe('restingBottom', () => {
  it('rests the reading ball low, its bottom past the bottom of its box', () => {
    expect(restingBottom('reading', 80)).toBeGreaterThan(40);
    expect(restingBottom('idle', 80)).toBeCloseTo(38.4);
  });
});
