/** 8 x 8 Bayer thresholds, 0 to 63, row by row: the orb's ordered dither. */
const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28,
  52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7,
  39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
];

/**
 * The ordered-dither threshold of grain (x, y), both whole and not negative, in (0, 1): the grain
 * is lit where what covers it passes the threshold, so a cover of 0.25 lights a regular quarter.
 */
export function orderedThreshold(x: number, y: number): number {
  return ((BAYER[(y & 7) * 8 + (x & 7)] ?? 0) + 0.5) / 64;
}
