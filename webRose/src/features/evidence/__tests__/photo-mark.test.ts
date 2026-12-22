import { describe, expect, it } from 'vitest';
import {
  boxOf,
  cropOf,
  framing,
  MARK_POINTS_MAX,
  MARK_STROKES_MAX,
  pathOf,
  pinOf,
  pointAt,
  readStrokes,
  writeStrokes,
  type MarkStroke,
} from '../model/photo-mark';

const circle: MarkStroke[] = [
  [
    [0.4, 0.3],
    [0.5, 0.25],
    [0.6, 0.3],
    [0.6, 0.45],
    [0.4, 0.45],
  ],
];

describe('a mark’s strokes', () => {
  it('keeps each point on the photo, to four decimals', () => {
    expect(pointAt(0.123456, -0.2)).toEqual([0.1235, 0]);
    expect(pointAt(1.7, 0.5)).toEqual([1, 0.5]);
  });

  it('travels as JSON and reads back only what is a stroke, within its limits', () => {
    expect(readStrokes(writeStrokes(circle))).toEqual(circle);
    expect(readStrokes('[[[0.5,0.5]]]')).toEqual([[[0.5, 0.5]]]);
    for (const bad of ['', 'nada', '[]', '[[]]', '[[[0.1]]]', '[[[0.1,null]]]', '{"a":1}']) {
      expect(readStrokes(bad)).toBeNull();
    }
    const dot = [[0.5, 0.5]];
    expect(readStrokes(JSON.stringify(Array(MARK_STROKES_MAX).fill(dot)))).toHaveLength(24);
    expect(readStrokes(JSON.stringify(Array(MARK_STROKES_MAX + 1).fill(dot)))).toBeNull();
    const long = Array.from({ length: MARK_POINTS_MAX + 1 }, () => [0.5, 0.5]);
    expect(readStrokes(JSON.stringify([long]))).toBeNull();
  });

  it('draws a stroke smoothed through the middle of its points, a lone point as a dot', () => {
    expect(pathOf([[0.5, 0.5]], 1.5)).toBe('M750 500h0');
    expect(
      pathOf(
        [
          [0, 0],
          [0.5, 0.5],
        ],
        2,
      ),
    ).toBe('M0 0L1000 500');
    expect(
      pathOf(
        [
          [0, 0],
          [0.1, 0.2],
          [0.2, 0],
        ],
        1,
      ),
    ).toBe('M0 0Q100 200 150 100L200 0');
    expect(pathOf([], 1)).toBe('');
  });

  it('pins a mark at the top right of its strokes, inside the photo', () => {
    expect(boxOf(circle)).toEqual({ left: 0.4, top: 0.25, right: 0.6, bottom: 0.45 });
    expect(pinOf(circle)).toEqual([0.6, 0.25]);
    expect(pinOf([[[1, 0]]])).toEqual([0.96, 0.04]);
  });

  it('frames a thumbnail round the strokes, in its shape and inside the photo', () => {
    const crop = cropOf({ strokes: circle, aspect: 1.5 }, 4 / 3);
    const width = (crop.right - crop.left) * 1.5;
    const height = crop.bottom - crop.top;
    expect(width / height).toBeCloseTo(4 / 3, 5);
    expect(crop.left).toBeLessThan(0.4);
    expect(crop.right).toBeGreaterThan(0.6);
    expect(crop.top).toBeGreaterThanOrEqual(0);
    expect(crop.bottom).toBeLessThanOrEqual(1);
    const corner = cropOf({ strokes: [[[0.99, 0.99]]], aspect: 1 }, 4 / 3);
    expect(corner.right).toBeCloseTo(1, 5);
    expect(corner.bottom).toBeCloseTo(1, 5);
    const whole = cropOf(
      {
        strokes: [
          [
            [0, 0],
            [1, 1],
          ],
        ],
        aspect: 1,
      },
      4 / 3,
    );
    expect(whole.left).toBeCloseTo(0, 5);
    expect(whole.right).toBeCloseTo(1, 5);
    expect(whole.bottom - whole.top).toBeCloseTo(0.75, 5);
    expect(framing({ left: 0.25, top: 0.5, right: 0.75, bottom: 1 })).toEqual({
      width: '200%',
      height: '200%',
      left: '-50%',
      top: '-100%',
    });
  });
});
