import { describe, expect, it } from 'vitest';
import { containBox, restPose, thumbPose } from '../lib/inspector-flight';

describe('the flight of a photo into the inspector', () => {
  it('fits a photo whole and centred in its frame', () => {
    const frame = { x: 0, y: 0, width: 1000, height: 500 };
    expect(containBox(frame, 2)).toEqual({ x: 0, y: 0, width: 1000, height: 500 });
    expect(containBox(frame, 1)).toEqual({ x: 250, y: 0, width: 500, height: 500 });
    expect(containBox(frame, 4)).toEqual({ x: 0, y: 125, width: 1000, height: 250 });
    expect(containBox(frame, 0)).toBe(frame);
  });

  it('makes the whole photo look like its thumbnail, cropped to fill it', () => {
    // A 4:3 photo laid out at 400×300, its thumbnail a 100×100 square at (10, 20).
    const pose = thumbPose(
      { x: 300, y: 100, width: 400, height: 300 },
      { x: 10, y: 20, width: 100, height: 100 },
      12,
    );
    // Scaled to cover the square (1/3) and centred on it; the sides cropped off.
    expect(pose.transform).toBe('translate(-306.67px, -80px) scale(0.3333)');
    expect(pose.clipPath).toBe('inset(0px 50px 0px 50px round 36px)');
  });

  it('rests whole, with the corners asked for', () => {
    expect(restPose(6)).toEqual({
      transform: 'translate(0px, 0px) scale(1)',
      clipPath: 'inset(0px 0px 0px 0px round 6px)',
    });
  });
});
