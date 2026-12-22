import { describe, expect, it } from 'vitest';
import { STRIKE_SECONDS, toolsFrame } from '../grain-tools';

/** The wall's courses and whether sparks fly, `blows` into the work, with everything out. */
function at(blows: number) {
  const frame = toolsFrame(blows * STRIKE_SECONDS, 0, 1, 0);
  return { courses: frame.stack[3], sparks: frame.spark[3] === 1 };
}

describe('toolsFrame', () => {
  it('lays a course of the wall at each blow, up to four', () => {
    expect(at(0).courses).toBe(0);
    expect(at(0.5).courses).toBe(1);
    expect(at(1.5).courses).toBe(2);
    expect(at(2.5).courses).toBe(3);
    expect(at(3.5).courses).toBe(4);
    expect(at(9.5).courses).toBe(4);
  });

  it('grows the newest course in just after its blow', () => {
    const growing = at(1.05).courses;
    expect(growing).toBeGreaterThan(1);
    expect(growing).toBeLessThan(2);
  });

  it('throws sparks just after each blow, not while the hammer is raised', () => {
    expect(at(1.1).sparks).toBe(true);
    expect(at(1.7).sparks).toBe(false);
  });

  it('keeps everything inside the ball while the work is in, and no sparks', () => {
    const frame = toolsFrame(STRIKE_SECONDS * 1.1, 0, 0, 0);

    expect(frame.stack[2]).toBe(0);
    expect(frame.size).toBeLessThan(0.01);
    expect(frame.spark[3]).toBe(0);
  });
});
