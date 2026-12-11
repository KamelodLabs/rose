import {
  clamp,
  hash,
  inkAt,
  inkBeam,
  inkBox,
  inkLine,
  inkMark,
  inkSolid,
  lerp,
  smooth,
  type Ink,
  type Paint,
} from '@/shared/lib/grain-ink';
import type { Box, Point, Spot } from './grain-obra';

/**
 * What moves over the obra in Evidencia's scene (grain-evidence.ts): the viewfinder's four
 * corners, the crack it finds in Racing and the welder's sparks that mend it, and the prints it
 * takes, each a grain copy of what the viewfinder framed, with the hour it was taken under it and,
 * once the crack is mended, its check.
 */

const CORNER: Paint = { cover: 1, hue: 'polar' };
const CROSS: Paint = { cover: 0.7, hue: 'polar' };
const BORDER: Paint = { cover: 0.88, hue: 'polar' };
const STAMP: Paint = { cover: 1, hue: 'polar' };
const CHECK: Paint = { cover: 1, hue: 'glacial' };
const PATCH: Paint = { cover: 0.95, hue: 'glacial' };

/** The viewfinder's box centred on `at`. */
export function finderBox(at: Point, size: { w: number; h: number }): Box {
  return { x: Math.round(at.x - size.w / 2), y: Math.round(at.y - size.h / 2), ...size };
}

/** The four corners of the viewfinder round `box`, held `open` pixels out from it. */
export function drawCorners(ink: Ink, box: Box, open: number): void {
  const arm = Math.max(5, Math.round(box.w * 0.22));
  const [x0, y0] = [Math.round(box.x - open), Math.round(box.y - open)];
  const [x1, y1] = [Math.round(box.x + box.w + open), Math.round(box.y + box.h + open)];
  for (const [x, y, sx, sy] of [
    [x0, y0, 1, 1],
    [x1, y0, -1, 1],
    [x0, y1, 1, -1],
    [x1, y1, -1, -1],
  ] as const) {
    inkBeam(ink, [x, y, x + sx * arm, y], CORNER);
    inkBeam(ink, [x, y, x, y + sy * arm], CORNER);
  }
}

/** A small cross at the viewfinder's centre once it holds still on what it found. */
export function drawCross(ink: Ink, at: Point, strength: number): void {
  if (strength <= 0.02) return;
  const paint = { cover: CROSS.cover * strength, hue: CROSS.hue };
  const [x, y] = [Math.round(at.x), Math.round(at.y)];
  inkLine(ink, [x - 3, y, x - 1, y], paint);
  inkLine(ink, [x + 1, y, x + 3, y], paint);
  inkLine(ink, [x, y - 3, x, y - 1], paint);
  inkLine(ink, [x, y + 1, x, y + 3], paint);
}

/** A crack's line: a jagged diagonal down a column's face, or a jagged run along a slab. */
export function crackPath(spot: Spot): Point[] {
  const jitter = (index: number) => Math.round((hash(spot.seed, index) - 0.5) * 3);
  if (spot.along === 'column') {
    return [-6, -3, 0, 3, 6].map((dy, index) => ({
      x: spot.x + Math.round(dy * 0.35) + jitter(index),
      y: spot.y + dy,
    }));
  }
  return [-7, -3, 0, 4, 7].map((dx, index) => ({
    x: spot.x + dx,
    y: spot.y + (index % 2 === 0 ? 0 : 1) + Math.min(0, jitter(index)),
  }));
}

/**
 * The crack in Racing, as strong as `cover`; `mend` (0 to 1) fills it in, grain by grain, with
 * the structure's own Glacial.
 */
export function drawCrack(ink: Ink, points: Point[], cover: number, mend = 0): void {
  points.slice(1).forEach((point, index) => {
    const from = points[index] ?? point;
    const steps = Math.max(1, Math.ceil(Math.hypot(point.x - from.x, point.y - from.y)));
    for (let step = 0; step <= steps; step += 1) {
      const x = lerp(from.x, point.x, step / steps);
      const y = lerp(from.y, point.y, step / steps);
      const mended = hash(Math.round(x * 7), Math.round(y * 13)) < mend;
      inkMark(ink, x, y, mended ? PATCH : { cover, hue: 'racing' });
    }
  });
}

/** The welder's sparks at `at`, `age` seconds into the mending: three bursts that fall and fade. */
export function drawSparks(ink: Ink, at: Point, age: number): void {
  for (let burst = 0; burst < 3; burst += 1) {
    const since = age - burst * 0.34;
    if (since < 0 || since > 0.8) continue;
    for (let index = 0; index < 7; index += 1) {
      const angle = -Math.PI * (0.1 + 0.8 * hash(index, burst + 40));
      const speed = 14 + 22 * hash(index + 9, burst);
      const x = at.x + Math.cos(angle) * speed * since;
      const y = at.y + Math.sin(angle) * speed * since + 40 * since * since;
      inkMark(ink, x, y, { cover: 1 - since / 0.8, hue: 'polar' });
    }
  }
}

/** Where the picture falls inside a print of `outer`: in from its border, over a deeper foot. */
export function pictureOf(outer: Box): Box {
  const foot = Math.round(outer.h * 0.2);
  return { x: outer.x + 2, y: outer.y + 2, w: outer.w - 4, h: outer.h - 4 - foot };
}

/** A print taken: the box the viewfinder framed, and the crack it showed, if any. */
export type Shot = { framed: Box; crack: Point[] | null };

/** A print on the roll or in flight: where it is, what it shows, and how strong. */
export type Print = { outer: Box; shot: Shot; alpha: number };

/** In the print's picture, a grain copy of what the viewfinder framed on `obra`, crack included. */
function drawPicture(ink: Ink, obra: Ink, picture: Box, { shot, alpha }: Print): void {
  const { framed } = shot;
  for (let y = 0; y < picture.h; y += 1) {
    for (let x = 0; x < picture.w; x += 1) {
      const seenX = framed.x + (x / picture.w) * framed.w;
      const seen = inkAt(obra, seenX, framed.y + (y / picture.h) * framed.h);
      if (!seen) continue;
      inkMark(ink, picture.x + x, picture.y + y, { cover: seen.cover * alpha, hue: seen.hue });
    }
  }
  if (!shot.crack) return;
  const scale = (point: Point) => ({
    x: picture.x + ((point.x - framed.x) / framed.w) * picture.w,
    y: picture.y + ((point.y - framed.y) / framed.h) * picture.h,
  });
  drawCrack(ink, shot.crack.map(scale), alpha);
}

/**
 * A print, as strong as its `alpha`: its border, its foot, and in its picture what the viewfinder
 * framed. It hides what is behind it.
 */
export function drawPrint(ink: Ink, obra: Ink, print: Print): void {
  const { outer, alpha } = print;
  if (alpha <= 0.02 || outer.w < 6) return;
  const picture = pictureOf(outer);
  const border = { cover: BORDER.cover * alpha, hue: BORDER.hue };
  const foot = picture.y + picture.h + 1;
  inkSolid(ink, [outer.x, outer.y, outer.w, outer.h]);
  inkBox(ink, [outer.x, outer.y, outer.w, 1], border);
  inkBox(ink, [outer.x, outer.y, 1, outer.h], border);
  inkBox(ink, [outer.x + outer.w - 1, outer.y, 1, outer.h], border);
  inkBox(ink, [outer.x, foot, outer.w, outer.y + outer.h - foot], border);
  drawPicture(ink, obra, picture, print);
}

/** A tick drawn over the print's picture as `progress` runs from 0 to 1: the incidencia closed. */
export function drawCheck(ink: Ink, outer: Box, progress: number): void {
  if (progress <= 0) return;
  const picture = pictureOf(outer);
  const points = [
    { x: picture.x + picture.w * 0.56, y: picture.y + picture.h * 0.62 },
    { x: picture.x + picture.w * 0.7, y: picture.y + picture.h * 0.8 },
    { x: picture.x + picture.w * 0.94, y: picture.y + picture.h * 0.3 },
  ];
  const [a, b, c] = points as [Point, Point, Point];
  const first = Math.hypot(b.x - a.x, b.y - a.y);
  const second = Math.hypot(c.x - b.x, c.y - b.y);
  const reach = smooth(progress) * (first + second);
  const end = Math.min(1, reach / first);
  inkBeam(ink, [a.x, a.y, lerp(a.x, b.x, end), lerp(a.y, b.y, end)], CHECK);
  if (reach > first) {
    const along = clamp((reach - first) / second, 0, 1);
    inkBeam(ink, [b.x, b.y, lerp(b.x, c.x, along), lerp(b.y, c.y, along)], CHECK);
  }
}

/** Digits three pixels wide and five tall, and the colon, row by row. */
const DIGITS: Record<string, readonly string[]> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  ':': ['0', '1', '0', '1', '0'],
};

/** The hour a print was taken, `09:41`, under it from `x`; `shown` characters of it so far. */
export function drawStamp(ink: Ink, text: string, at: Point, shown = text.length): void {
  let x = Math.round(at.x);
  for (const character of text.slice(0, shown)) {
    const rows = DIGITS[character] ?? [];
    rows.forEach((row, dy) => {
      [...row].forEach((bit, dx) => {
        if (bit === '1') inkMark(ink, x + dx, Math.round(at.y) + dy, STAMP);
      });
    });
    x += (rows[0]?.length ?? 3) + 1;
  }
}

/** How wide a stamp is, to centre it under its print. */
export function stampWidth(text: string): number {
  return [...text].reduce(
    (width, character) => width + (DIGITS[character]?.[0]?.length ?? 3) + 1,
    -1,
  );
}
