import type { GrainPalette } from '@/shared/lib/grain-palette';

/**
 * The layer the grain pictures are drawn in, the Programa's site (features/schedule) and
 * Evidencia's obra (features/evidence): per CSS pixel, how much grain covers it, in which anchor,
 * and whether it hides what is behind it. Each stage dithers it with the orb's 8 x 8 Bayer screen.
 */

export type Hue = keyof GrainPalette;
const HUES: readonly Hue[] = ['polar', 'glacial', 'racing'];

/** How a shape is painted: how much grain covers it, and in which anchor. */
export type Paint = { cover: number; hue: Hue };

/**
 * A layer drawn shape by shape: the grain over each CSS pixel and its anchor, and where a solid
 * body (a cab, a counterweight, a truck) hides the grid and the bars behind it.
 */
export type Ink = {
  columns: number;
  rows: number;
  cover: Float32Array;
  hue: Uint8Array;
  solid: Uint8Array;
};

export type Segment = readonly [x0: number, y0: number, x1: number, y1: number];
export type Rect = readonly [x: number, y: number, width: number, height: number];

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

/** Smoothstep of `t` clamped to 0..1: eases in and out of every move. */
export function smooth(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** Two integers hashed into [0, 1). */
export function hash(x: number, y: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Where `time` is in a loop of `period` seconds, 0 to 1. */
export function phaseOf(time: number, period: number): number {
  return (((time / period) % 1) + 1) % 1;
}

export function inkOf(columns: number, rows: number): Ink {
  const size = columns * rows;
  return {
    columns,
    rows,
    cover: new Float32Array(size),
    hue: new Uint8Array(size),
    solid: new Uint8Array(size),
  };
}

/** Copies `from` into `to`, both of the same size. */
export function inkCopy(to: Ink, from: Ink): void {
  to.cover.set(from.cover);
  to.hue.set(from.hue);
  to.solid.set(from.solid);
}

/** Puts grain at (x, y), unless something there already covers it more. */
export function inkMark(ink: Ink, x: number, y: number, paint: Paint): void {
  const [column, row] = [Math.round(x), Math.round(y)];
  if (column < 0 || row < 0 || column >= ink.columns || row >= ink.rows) return;
  const at = row * ink.columns + column;
  if ((ink.cover[at] ?? 0) >= paint.cover) return;
  ink.cover[at] = paint.cover;
  ink.hue[at] = HUES.indexOf(paint.hue);
}

/** Puts grain at (x, y) over whatever was there, such as a tree in front of a facade. */
export function inkSet(ink: Ink, x: number, y: number, paint: Paint): void {
  const [column, row] = [Math.round(x), Math.round(y)];
  if (column < 0 || row < 0 || column >= ink.columns || row >= ink.rows) return;
  const at = row * ink.columns + column;
  ink.cover[at] = paint.cover;
  ink.hue[at] = HUES.indexOf(paint.hue);
}

export function inkLine(ink: Ink, [x0, y0, x1, y1]: Segment, paint: Paint): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let step = 0; step <= steps; step += 1) {
    inkMark(ink, lerp(x0, x1, step / steps), lerp(y0, y1, step / steps), paint);
  }
}

/** A line two pixels thick: the second runs a pixel below a flat line, beside a steep one. */
export function inkBeam(ink: Ink, segment: Segment, paint: Paint): void {
  const [x0, y0, x1, y1] = segment;
  const flat = Math.abs(x1 - x0) >= Math.abs(y1 - y0);
  inkLine(ink, segment, paint);
  inkLine(ink, flat ? [x0, y0 + 1, x1, y1 + 1] : [x0 + 1, y0, x1 + 1, y1], paint);
}

export function inkBox(ink: Ink, [x, y, width, height]: Rect, paint: Paint): void {
  for (let row = Math.round(y); row <= Math.round(y + height); row += 1) {
    for (let column = Math.round(x); column <= Math.round(x + width); column += 1) {
      inkMark(ink, column, row, paint);
    }
  }
}

/** Marks a body that hides what is behind it, whether or not its own grain is lit there. */
export function inkSolid(ink: Ink, [x, y, width, height]: Rect): void {
  for (let row = Math.max(0, Math.round(y)); row <= Math.round(y + height); row += 1) {
    if (row >= ink.rows) return;
    for (let column = Math.max(0, Math.round(x)); column <= Math.round(x + width); column += 1) {
      if (column < ink.columns) ink.solid[row * ink.columns + column] = 1;
    }
  }
}

/** A filled body: its grain, a rim of steel round it, and nothing of the grid behind it. */
export function inkBody(ink: Ink, rect: Rect, fill: Paint, rim: Paint): void {
  const [x, y, width, height] = rect;
  inkSolid(ink, rect);
  inkBox(ink, rect, fill);
  inkLine(ink, [x, y, x + width, y], rim);
  inkLine(ink, [x, y + height, x + width, y + height], rim);
  inkLine(ink, [x, y, x, y + height], rim);
  inkLine(ink, [x + width, y, x + width, y + height], rim);
}

type Corner = readonly [number, number];

/** A filled triangle, its pixels inside all three edges. */
export function inkTriangle(ink: Ink, [a, b, c]: readonly [Corner, Corner, Corner], paint: Paint) {
  const edge = (p: Corner, q: Corner, x: number, y: number) =>
    (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
  const area = edge(a, b, c[0], c[1]);
  if (Math.abs(area) < 1e-6) return;
  const [left, right] = [Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0])];
  const [top, bottom] = [Math.min(a[1], b[1], c[1]), Math.max(a[1], b[1], c[1])];
  for (let y = Math.floor(top); y <= Math.ceil(bottom); y += 1) {
    for (let x = Math.floor(left); x <= Math.ceil(right); x += 1) {
      const inside = [edge(a, b, x, y), edge(b, c, x, y), edge(c, a, x, y)];
      if (inside.every((value) => value * area >= 0)) inkMark(ink, x, y, paint);
    }
  }
}

/** A ring of radius `r` round (x, y), and its hub. */
export function inkWheel(ink: Ink, [x, y]: readonly [number, number], r: number, paint: Paint) {
  const steps = Math.max(12, Math.ceil(r * 8));
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2;
    inkMark(ink, x + Math.cos(angle) * r, y + Math.sin(angle) * r, paint);
  }
  inkMark(ink, x, y, paint);
}

/** The grain the layer has at (x, y), if any. */
export function inkAt(ink: Ink, x: number, y: number): Paint | null {
  const [column, row] = [Math.round(x), Math.round(y)];
  if (column < 0 || row < 0 || column >= ink.columns || row >= ink.rows) return null;
  const at = row * ink.columns + column;
  const cover = ink.cover[at] ?? 0;
  return cover > 0 ? { cover, hue: HUES[ink.hue[at] ?? 0] ?? 'polar' } : null;
}

/** The anchor of the grain at index `at` of the layer. */
export function hueAt(ink: Ink, at: number): Hue {
  return HUES[ink.hue[at] ?? 0] ?? 'polar';
}

/** A light two pixels across with a faint ring of glow. */
export function inkLight(ink: Ink, [x, y]: readonly [number, number], paint: Paint): void {
  if (paint.cover <= 0.01) return;
  inkBox(ink, [x - 2, y - 2, 4, 4], { cover: paint.cover * 0.22, hue: paint.hue });
  inkBox(ink, [x - 1, y - 1, 1, 1], paint);
}

/** A warning light's blink: on about a second in every 2.2, easing on and off. */
export function blink(time: number, offset: number): number {
  const p = phaseOf(time / 2.2 + offset, 1);
  return smooth(p / 0.06) * (1 - smooth((p - 0.34) / 0.08));
}
