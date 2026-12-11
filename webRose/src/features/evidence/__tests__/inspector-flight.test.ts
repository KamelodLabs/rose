import { describe, expect, it } from 'vitest';
import { containBox, cropIn, cropPose, restPose, thumbPose } from '../lib/inspector-flight';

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

  it('makes the whole photo look like a note’s thumbnail, framed round its mark', () => {
    // A 4:3 photo laid out at 400×300; the thumbnail, 120×90 at (10, 20), shows its middle half.
    const pose = cropPose(
      { x: 300, y: 100, width: 400, height: 300 },
      { x: 10, y: 20, width: 120, height: 90 },
      { left: 0.25, top: 0.25, right: 0.75, bottom: 0.75 },
      10,
    );
    // Scaled so the middle half fills the thumbnail, and everything round it cropped off.
    expect(pose.transform).toBe('translate(-350px, -125px) scale(0.6000)');
    expect(pose.clipPath).toBe('inset(75px 100px 75px 100px round 16.67px)');
  });

  it('reads the crop a thumbnail says, or none', () => {
    expect(cropIn('0.1 0.2 0.6 0.7')).toEqual({ left: 0.1, top: 0.2, right: 0.6, bottom: 0.7 });
    expect(cropIn(undefined)).toBeNull();
    expect(cropIn('0.1 0.2 0.6')).toBeNull();
    expect(cropIn('0.6 0.2 0.1 0.7')).toBeNull();
    expect(cropIn('a b c d')).toBeNull();
  });

  it('rests whole, with the corners asked for', () => {
    expect(restPose(6)).toEqual({
      transform: 'translate(0px, 0px) scale(1)',
      clipPath: 'inset(0px 0px 0px 0px round 6px)',
    });
  });
});
