import {
  clamp,
  inkBeam,
  inkBody,
  inkBox,
  inkLine,
  inkMark,
  inkSolid,
  lerp,
  type Ink,
  type Paint,
} from '@/shared/lib/grain-ink';

/**
 * A tower crane of the grain sites (the Programa's, features/schedule/lib/grain-site.ts, and the
 * one by Evidencia's finished obra), drawn as a builder would sketch one: a lattice mast of two
 * chords on its concrete footing, the slewing unit and the operator's cab at its top, a jib that
 * tapers to its tip and a counter-jib with its blocks of counterweight, both hung from the
 * cat-head by their pendants, and the trolley running under the jib with the hook block on its
 * ropes. The steel is Polar grain, solid on its chords and lighter in its lattice; the cab's glass
 * is Glacial.
 */

/**
 * Where a crane stands, in CSS pixels from the stage's top left: the axis of its mast, the lower
 * chord of its jib and the jib's tip, the end of its counter-jib, the top of its cat-head, and
 * where it slings its loads, by its mast and clear of the bars.
 */
export type Crane = {
  mast: number;
  top: number;
  tip: number;
  counter: number;
  peak: number;
  pickup: number;
};

/** How far the pickup stands from the mast, past the cab. */
export const PICKUP = 21;
/** Half the mast's width, chord to chord. */
const MAST = 6;
/** How wide the counterweight hangs at the counter-jib's end. */
const WEIGHT = 15;

/**
 * A crane with its mast at `mast`, its jib's lower chord at `top` and its tip at `tip`; `room` is
 * how far the stage reaches past the mast behind it, so the counterweight shows when it fits.
 */
export function craneAt(mast: number, top: number, tip: number, room: number): Crane {
  const side = Math.sign(tip - mast) || -1;
  const reach = Math.abs(tip - mast);
  const fits = room - WEIGHT - 2;
  const counter = clamp(reach * 0.22, 30, fits >= 30 ? Math.min(64, fits) : 64);
  return {
    mast,
    top,
    tip,
    counter: mast - side * counter,
    peak: top - clamp(top - 5, 14, 26),
    pickup: mast + side * PICKUP,
  };
}

const CHORD: Paint = { cover: 1, hue: 'polar' };
const LATTICE: Paint = { cover: 0.72, hue: 'polar' };
const PENDANT: Paint = { cover: 0.75, hue: 'polar' };
const PLATE: Paint = { cover: 0.42, hue: 'polar' };
const BLOCK: Paint = { cover: 0.58, hue: 'polar' };
const GLASS: Paint = { cover: 0.85, hue: 'glacial' };
const STEEL: Paint = { cover: 1, hue: 'polar' };
const ROPE: Paint = { cover: 0.8, hue: 'polar' };
const HOOK: Paint = { cover: 0.9, hue: 'polar' };

function sideOf(crane: Crane): 1 | -1 {
  return crane.tip >= crane.mast ? 1 : -1;
}

/** The mast: two chords two pixels thick, braced in K panels of twelve pixels, on its footing. */
function drawMast(ink: Ink, crane: Crane, ground: number): void {
  const { mast, top } = crane;
  const head = top + 8;
  const [left, right] = [mast - MAST, mast + MAST - 1];
  inkBeam(ink, [left, ground, left, head], CHORD);
  inkBeam(ink, [right, ground, right, head], CHORD);
  for (let y = ground - 5, k = 0; y - 12 >= head; y -= 12, k += 1) {
    inkLine(ink, [left + 1, y, right, y], LATTICE);
    const [a, b] = k % 2 ? [right, left + 1] : [left + 1, right];
    inkLine(ink, [a, y, b, y - 12], LATTICE);
  }
  inkBody(ink, [mast - 13, ground - 4, 26, 4], BLOCK, STEEL);
}

/** How deep the jib is `along` (0 at the mast, 1 at its tip): it tapers from 11 pixels to 5. */
function jibDepth(along: number): number {
  return lerp(11, 5, clamp(along, 0, 1));
}

/** A lattice arm from the mast to `end`: chords two pixels thick and a W web between them. */
function drawArm(ink: Ink, crane: Crane, end: number, depth: (along: number) => number): void {
  const { mast, top } = crane;
  const length = Math.abs(end - mast);
  const step = Math.sign(end - mast) * 8;
  const upper = (x: number) => top - depth(Math.abs(x - mast) / Math.max(1, length));
  inkBeam(ink, [mast, top - 1, end, top - 1], CHORD);
  inkBeam(ink, [mast, upper(mast), end, upper(end)], CHORD);
  for (let x = mast; Math.abs(end - x) >= 8; x += step) {
    const middle = x + step / 2;
    inkLine(ink, [x, top - 1, middle, upper(middle) + 1], LATTICE);
    inkLine(ink, [middle, upper(middle) + 1, x + step, top - 1], LATTICE);
  }
  inkBeam(ink, [end, top, end, upper(end)], CHORD);
}

/** The cat-head over the mast and the pendants that hang the jib and the counter-jib from it. */
function drawHead(ink: Ink, crane: Crane): void {
  const { mast, top, tip, counter, peak } = crane;
  inkBeam(ink, [mast - 6, top - 11, mast - 1, peak], CHORD);
  inkBeam(ink, [mast + 5, top - 11, mast, peak], CHORD);
  for (const share of [0.35, 0.7]) {
    const y = Math.round(lerp(top - 11, peak, share));
    const half = lerp(5, 1, share);
    inkLine(ink, [mast - half, y, mast + half, y], LATTICE);
  }
  for (const along of [0.42, 0.8]) {
    const x = lerp(mast, tip, along);
    inkLine(ink, [mast, peak, x, top - jibDepth(along)], PENDANT);
  }
  inkLine(ink, [mast, peak, lerp(mast, counter, 0.9), top - 7], PENDANT);
}

/** The slewing unit at the mast's top and the operator's cab on the jib's side, glazed. */
function drawCab(ink: Ink, crane: Crane): void {
  const { mast, top } = crane;
  const side = sideOf(crane);
  inkBody(ink, [mast - 8, top + 1, 16, 6], PLATE, STEEL);
  const left = side > 0 ? mast + 8 : mast - 19;
  inkBody(ink, [left, top + 1, 11, 11], PLATE, STEEL);
  inkBox(ink, [side > 0 ? left + 5 : left + 2, top + 3, 4, 4], GLASS);
  inkLine(ink, [left + 1, top + 9, left + 10, top + 9], LATTICE);
}

/** The counterweight: three blocks hung at the counter-jib's end. */
function drawCounterweight(ink: Ink, crane: Crane): void {
  const { counter, top } = crane;
  const side = sideOf(crane);
  const left = side > 0 ? counter : counter - WEIGHT;
  inkBody(ink, [left, top + 1, WEIGHT, 15], BLOCK, STEEL);
  for (const y of [top + 6, top + 11]) inkLine(ink, [left, y, left + WEIGHT, y], STEEL);
}

/** What stands still of a crane: drawn once per size. */
export function drawCraneFrame(ink: Ink, crane: Crane, ground: number): void {
  drawMast(ink, crane, ground);
  drawArm(ink, crane, crane.tip, jibDepth);
  drawArm(ink, crane, crane.counter, () => 7);
  drawHead(ink, crane);
  drawCab(ink, crane);
  drawCounterweight(ink, crane);
}

/** The trolley under the jib at `trolley`, its two ropes, and the hook block at (`x`, `hook`). */
export function drawTackle(
  ink: Ink,
  crane: Crane,
  trolley: number,
  [x, hook]: readonly [number, number],
): void {
  const { top } = crane;
  inkBox(ink, [trolley - 5, top + 1, 10, 2], STEEL);
  inkSolid(ink, [trolley - 5, top + 1, 10, 2]);
  inkLine(ink, [trolley - 2, top + 4, x - 1, hook - 3], ROPE);
  inkLine(ink, [trolley + 2, top + 4, x + 1, hook - 3], ROPE);
  inkBox(ink, [x - 2, hook - 3, 4, 4], STEEL);
  inkSolid(ink, [x - 2, hook - 3, 4, 4]);
  // The hook itself, a J under the block.
  inkLine(ink, [x, hook + 2, x, hook + 3], HOOK);
  inkMark(ink, x - 1, hook + 4, HOOK);
  inkMark(ink, x - 2, hook + 3, HOOK);
}
