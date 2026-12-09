import type { GrainPalette } from '@/shared/lib/grain-palette';

/**
 * The site in the Programa's grain stage (see grain-gantt.ts): tower cranes building the program
 * in the making. Every bar is a beam. A crane slings it end on from the stack by its mast, hoists
 * it, runs it out along its jib as it turns square to the view, lowers it into its row, and a
 * welder's flash fixes it there. A wide stage has two cranes, each taking the bars on its side,
 * their jibs at two heights as on a real site; a narrow one has a single crane.
 *
 * The cranes answer the upload as well: a file dragged over the stage brings the nearest hook
 * down to it; dropped, that hook hoists the file up under the jib, where it hangs while it is
 * read; and the site fades away as the bars settle into the program read.
 *
 * The steel is Polar grain at part strength, so the cranes read as structure behind the program's
 * Glacial and Racing; their warning lights blink in Racing, as on the conversation's horizon.
 */

type Hue = keyof GrainPalette;
const HUES: readonly Hue[] = ['polar', 'glacial', 'racing'];

/** How a shape is painted: how much grain covers it, and in which anchor. */
export type Paint = { cover: number; hue: Hue };

/** A layer drawn shape by shape: the grain over each CSS pixel and its anchor. */
export type Ink = { columns: number; rows: number; cover: Float32Array; hue: Uint8Array };

type Segment = readonly [x0: number, y0: number, x1: number, y1: number];
type Rect = readonly [x: number, y: number, width: number, height: number];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function smooth(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

export function inkOf(columns: number, rows: number): Ink {
  const size = columns * rows;
  return { columns, rows, cover: new Float32Array(size), hue: new Uint8Array(size) };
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

export function inkLine(ink: Ink, [x0, y0, x1, y1]: Segment, paint: Paint): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let step = 0; step <= steps; step += 1) {
    inkMark(ink, lerp(x0, x1, step / steps), lerp(y0, y1, step / steps), paint);
  }
}

export function inkBox(ink: Ink, [x, y, width, height]: Rect, paint: Paint): void {
  for (let row = Math.round(y); row <= Math.round(y + height); row += 1) {
    for (let column = Math.round(x); column <= Math.round(x + width); column += 1) {
      inkMark(ink, column, row, paint);
    }
  }
}

/** The grain the layer has at (x, y), if any. */
export function inkAt(ink: Ink, x: number, y: number): Paint | null {
  const [column, row] = [Math.round(x), Math.round(y)];
  if (column < 0 || row < 0 || column >= ink.columns || row >= ink.rows) return null;
  const at = row * ink.columns + column;
  const cover = ink.cover[at] ?? 0;
  return cover > 0 ? { cover, hue: HUES[ink.hue[at] ?? 0] ?? 'polar' } : null;
}

/**
 * A tower crane, in CSS pixels from the stage's top left: the axis of its mast, the lower chord
 * of its jib and the jib's tip, the end of its counter-jib, its peak, and where it slings its
 * loads, by its mast and clear of the bars.
 */
export type Crane = {
  mast: number;
  top: number;
  tip: number;
  counter: number;
  peak: number;
  pickup: number;
};

/** The ground the cranes stand on, the area the bars take, and the cranes round it. */
export type SiteLayout = {
  ground: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  cranes: Crane[];
};

/** From this width in CSS pixels, two cranes share the stage. */
const TWO_CRANES_FROM = 640;

export function craneCount(columns: number): 1 | 2 {
  return columns >= TWO_CRANES_FROM ? 2 : 1;
}

function craneAt(mast: number, top: number, tip: number): Crane {
  const side = Math.sign(tip - mast) || -1;
  const reach = Math.abs(tip - mast);
  return {
    mast,
    top,
    tip,
    counter: mast - side * clamp(reach * 0.22, 28, 60),
    peak: top - 20,
    pickup: mast + side * 14,
  };
}

/**
 * The site for a stage `columns` by `rows` CSS pixels. Two cranes stand at the ends, the right
 * one higher, each jib reaching past the middle; one crane stands at the right of a narrow stage.
 * The bars keep below the lower jib, with room for a beam to pass over them.
 */
export function siteLayout(columns: number, rows: number): SiteLayout {
  const ground = Math.round((rows - 10) / 2) * 2;
  const pad = clamp(columns * 0.07, 44, 88);
  const high = Math.round(rows * 0.11);
  if (craneCount(columns) === 1) {
    const x0 = 20;
    return {
      ground,
      x0,
      x1: columns - pad,
      y0: high + 34,
      y1: ground - 8,
      cranes: [craneAt(columns - pad * 0.55, high, x0 - 4)],
    };
  }
  const [x0, x1] = [pad, columns - pad];
  const low = Math.round(rows * 0.19);
  return {
    ground,
    x0,
    x1,
    y0: low + 34,
    y1: ground - 8,
    cranes: [
      craneAt(pad * 0.55, low, lerp(x0, x1, 0.6)),
      craneAt(columns - pad * 0.55, high, lerp(x0, x1, 0.4)),
    ],
  };
}

/** Seconds a crane takes to lift a bar into place and come back: quicker when it works alone. */
export function liftSeconds(cranes: 1 | 2): number {
  return cranes === 2 ? 2.8 : 2.2;
}

/** Share of a lift at which its beam lands in its row. */
export const LANDS = 0.72;

/** Who lifts each bar, and when it starts, in seconds into the round. */
export type Lift = { crane: number; start: number };

/** Seconds into a round at which each crane starts its first lift. */
const FIRST_LIFT = [0.3, 1.2];

/**
 * The lifts of a round for bars centred at `centres` (0 to 1 across the calendar): with two
 * cranes, the left one takes the bars left of the middle and the right one the rest, each crane
 * one bar after another in their order.
 */
export function liftsFor(centres: readonly number[], cranes: 1 | 2): Lift[] {
  const seconds = liftSeconds(cranes);
  const taken = [0, 0];
  return centres.map((centre) => {
    const crane = cranes === 2 && centre >= 0.5 ? 1 : 0;
    const start = (FIRST_LIFT[crane] ?? 0) + (taken[crane] ?? 0) * seconds;
    taken[crane] = (taken[crane] ?? 0) + 1;
    return { crane, start };
  });
}

/** A bar where the stage draws it, in CSS pixels: its ends, the middle of its row, its half height. */
export type BarPlace = {
  left: number;
  right: number;
  middle: number;
  half: number;
  critical: boolean;
};

/** The file being read, slung from a crane's hook `t` seconds ago, from where it was dropped. */
export type SheetLift = { crane: number; t: number; from: { x: number; y: number } | null };

/** What the site shows at a moment. */
export type SiteFrame = {
  layout: SiteLayout;
  /** Each crane's lift: the bar it carries and how far through the lift it is (0 to 1). */
  lifts: ({ bar: BarPlace; t: number } | null)[];
  sheet: SheetLift | null;
  /** A file dragged over the stage, and how hard it draws the nearest hook (0 to 1). */
  pull: { x: number; y: number; strength: number };
  /** Half the height of a bar, for the beams on the stacks. */
  half: number;
  time: number;
};

/** A crane's moving parts at a moment: its trolley, its hook and what hangs from it. */
type Pose = { trolley: number; hook: number; load: Load | null };

type Load =
  | { kind: 'beam'; width: number; half: number; hue: Hue; cover: number }
  | { kind: 'sheet'; cover: number };

const CHORD: Paint = { cover: 0.9, hue: 'polar' };
const BRACE: Paint = { cover: 0.72, hue: 'polar' };
const PENDANT: Paint = { cover: 0.55, hue: 'polar' };
const CAB: Paint = { cover: 0.6, hue: 'polar' };
const WEIGHT: Paint = { cover: 0.75, hue: 'polar' };
const CABLE: Paint = { cover: 0.75, hue: 'polar' };
const STEEL: Paint = { cover: 1, hue: 'polar' };
const STACK: Paint = { cover: 0.7, hue: 'glacial' };

/** How far a beam hangs below its hook, on its slings. */
const SLING = 8;
/** How wide a beam looks end on, before it turns square to the view. */
const END_ON = 8;

/** Which crane reaches `x` best: the one on that side of the middle. */
export function craneFor(layout: SiteLayout, x: number): number {
  return layout.cranes.length === 2 && x >= (layout.x0 + layout.x1) / 2 ? 1 : 0;
}

/** Where a crane's trolley may run: from its pickup to its tip. */
function onJib(crane: Crane, x: number): number {
  return clamp(x, Math.min(crane.pickup, crane.tip), Math.max(crane.pickup, crane.tip));
}

/** Where the next beam waits: on top of the two lying by the mast. */
function stackTop(layout: SiteLayout, half: number): number {
  return layout.ground - 2 * half - 1;
}

type Key = readonly [at: number, trolley: number, hook: number, width: number];

/** A lift through its phases: dip, hoist, run (turning), lower, land, back. */
function liftKeys(crane: Crane, layout: SiteLayout, bar: BarPlace): Key[] {
  const rest = crane.top + 10;
  const up = crane.top + 12;
  const picked = stackTop(layout, bar.half) - 2 * bar.half - SLING;
  const inRow = bar.middle - bar.half - SLING;
  const [centre, width] = [onJib(crane, (bar.left + bar.right) / 2), bar.right - bar.left];
  return [
    [0, crane.pickup, rest, END_ON],
    [0.14, crane.pickup, picked, END_ON],
    [0.34, crane.pickup, up, END_ON],
    [0.56, centre, up, width],
    [LANDS, centre, inRow, width],
    [0.79, centre, inRow - 2, width],
    [1, crane.pickup, rest, END_ON],
  ];
}

/** A crane `t` of the way (0 to 1) through lifting `bar`. */
function liftPose(crane: Crane, layout: SiteLayout, lift: { bar: BarPlace; t: number }): Pose {
  const keys = liftKeys(crane, layout, lift.bar);
  const t = clamp(lift.t, 0, 1);
  const next = Math.max(
    1,
    keys.findIndex(([at]) => at >= t),
  );
  const [t0, x0, y0, w0] = keys[next - 1] ?? keys[0] ?? [0, 0, 0, 0];
  const [t1, x1, y1, w1] = keys[next] ?? [1, x0, y0, w0];
  const k = smooth((t - t0) / Math.max(1e-6, t1 - t0));
  const carrying = t >= 0.14 && t < LANDS;
  const { half, critical } = lift.bar;
  const load: Load | null = carrying
    ? { kind: 'beam', width: lerp(w0, w1, k), half, hue: critical ? 'racing' : 'glacial', cover: 1 }
    : null;
  return { trolley: lerp(x0, x1, k), hook: lerp(y0, y1, k), load };
}

/** Seconds the hook takes to hoist the file from where it was dropped up under the jib. */
const SHEET_HOIST = 0.9;
/** The file as it hangs: a sheet with a folded corner, its top this far below the hook. */
const SHEET = { width: 16, height: 20, fold: 5, hang: 6 };

/** A crane hoisting the file being read and holding it while it is read. */
function sheetPose(crane: Crane, layout: SiteLayout, sheet: SheetLift): Pose {
  const middle = (layout.y0 + layout.y1) / 2;
  const start = sheet.from ?? { x: lerp(crane.pickup, crane.tip, 0.5), y: middle };
  const low = clamp(start.y - SHEET.hang - SHEET.height / 2, crane.top + 10, layout.ground - 30);
  return {
    trolley: onJib(crane, start.x),
    hook: lerp(low, crane.top + 10, smooth(sheet.t / SHEET_HOIST)),
    load: { kind: 'sheet', cover: clamp(sheet.t / 0.25, 0, 1) },
  };
}

function restPose(crane: Crane, time: number): Pose {
  return { trolley: crane.pickup, hook: crane.top + 10 + Math.sin(time * 1.3), load: null };
}

/** The nearest hook comes down to a file dragged over the stage, its load set aside. */
function reachFor(crane: Crane, pose: Pose, frame: SiteFrame): Pose {
  const { pull, layout } = frame;
  const s = pull.strength;
  const hook = clamp(pull.y - 12, crane.top + 10, layout.ground - 6);
  const load = pose.load ? { ...pose.load, cover: pose.load.cover * (1 - s) } : null;
  return {
    trolley: lerp(pose.trolley, onJib(crane, pull.x), s),
    hook: lerp(pose.hook, hook, s),
    load,
  };
}

function poseOf(frame: SiteFrame, index: number): Pose {
  const crane = frame.layout.cranes[index];
  if (!crane) return { trolley: 0, hook: 0, load: null };
  const lift = frame.lifts[index];
  let pose = lift ? liftPose(crane, frame.layout, lift) : restPose(crane, frame.time);
  if (frame.sheet?.crane === index) pose = sheetPose(crane, frame.layout, frame.sheet);
  const reaching = frame.pull.strength > 0.01 && craneFor(frame.layout, frame.pull.x) === index;
  return reaching ? reachFor(crane, pose, frame) : pose;
}

/** A mast of two chords, zigzag braced. */
function drawMast(ink: Ink, crane: Crane, ground: number): void {
  const { mast, top } = crane;
  inkLine(ink, [mast - 4, ground, mast - 4, top], CHORD);
  inkLine(ink, [mast + 4, ground, mast + 4, top], CHORD);
  for (let y = ground, k = 0; y - 8 >= top; y -= 8, k += 1) {
    const [a, b] = k % 2 ? [mast + 4, mast - 4] : [mast - 4, mast + 4];
    inkLine(ink, [a, y, b, y - 8], BRACE);
  }
}

/** A jib from the mast to `end`: two chords five pixels apart, zigzag braced. */
function drawJib(ink: Ink, crane: Crane, end: number): void {
  const { mast, top } = crane;
  const step = Math.sign(end - mast) * 6;
  inkLine(ink, [mast, top, end, top], CHORD);
  inkLine(ink, [mast, top - 5, end, top - 5], CHORD);
  for (let x = mast, k = 0; Math.abs(end - x) >= 6; x += step, k += 1) {
    const [a, b] = k % 2 ? [top, top - 5] : [top - 5, top];
    inkLine(ink, [x, a, x + step, b], BRACE);
  }
}

/** The peak and its pendants, the cab under the jib and the counterweight. */
function drawHead(ink: Ink, crane: Crane): void {
  const { mast, top, tip, counter, peak } = crane;
  const side = Math.sign(tip - mast);
  inkLine(ink, [mast - 3, top - 5, mast, peak], CHORD);
  inkLine(ink, [mast + 3, top - 5, mast, peak], CHORD);
  inkLine(ink, [mast, peak, lerp(mast, tip, 0.62), top - 5], PENDANT);
  inkLine(ink, [mast, peak, counter, top - 5], PENDANT);
  inkBox(ink, [side > 0 ? mast + 3 : mast - 12, top + 1, 9, 7], CAB);
  inkBox(ink, [side > 0 ? counter : counter - 12, top + 1, 12, 9], WEIGHT);
}

/** A steel beam seen end on, an I: its two flanges and the web between them. */
function drawBeamEnd(ink: Ink, [x, y]: readonly [number, number], height: number, paint: Paint) {
  const left = Math.round(x - END_ON / 2);
  inkBox(ink, [left, y, END_ON - 1, 1], paint);
  inkBox(ink, [left, y + height - 2, END_ON - 1, 1], paint);
  inkBox(ink, [left + END_ON / 2 - 1, y + 2, 1, height - 5], paint);
}

/** Two beams lying end on by the mast, side by side; the next one waits on top of them. */
function drawStack(ink: Ink, crane: Crane, layout: SiteLayout, half: number): void {
  const height = 2 * half;
  for (const side of [-1, 1]) {
    drawBeamEnd(
      ink,
      [crane.pickup + side * (END_ON / 2 + 1), layout.ground - height - 1],
      height,
      STACK,
    );
  }
}

let still: { key: string; ink: Ink } | null = null;

/** What stands still on the site, drawn once for each size and kept. */
function stillInk(layout: SiteLayout, columns: number, rows: number, half: number): Ink {
  const key = `${columns}x${rows}x${half}`;
  if (still?.key === key) return still.ink;
  const ink = inkOf(columns, rows);
  for (const crane of layout.cranes) {
    drawMast(ink, crane, layout.ground);
    drawJib(ink, crane, crane.tip);
    drawJib(ink, crane, crane.counter);
    drawHead(ink, crane);
    drawStack(ink, crane, layout, half);
  }
  still = { key, ink };
  return ink;
}

/** A beam on its slings: end on at first, then square to the view as it turns. */
function drawBeam(ink: Ink, x: number, hook: number, beam: Extract<Load, { kind: 'beam' }>): void {
  const top = hook + SLING;
  const spread = Math.min(beam.width * 0.4, 34);
  const slings: Paint = { cover: 0.6 * beam.cover, hue: 'polar' };
  const steel: Paint = { cover: 0.8 * beam.cover, hue: beam.hue };
  if (beam.width <= END_ON + 1) drawBeamEnd(ink, [x, top], 2 * beam.half, steel);
  else inkBox(ink, [x - beam.width / 2, top, beam.width, 2 * beam.half - 1], steel);
  inkLine(ink, [x, hook + 1, x - spread, top], slings);
  inkLine(ink, [x, hook + 1, x + spread, top], slings);
}

/** The file on its strap: a sheet with its corner folded and a grid of cells. */
function drawSheet(ink: Ink, x: number, hook: number, cover: number): void {
  const { width, height, fold, hang } = SHEET;
  const [left, top] = [Math.round(x - width / 2), hook + hang];
  const edge: Paint = { cover: 0.9 * cover, hue: 'polar' };
  const cell: Paint = { cover: 0.75 * cover, hue: 'glacial' };
  inkLine(ink, [x, hook + 1, x, top], { cover: 0.55 * cover, hue: 'polar' });
  inkLine(ink, [left, top, left + width - fold, top], edge);
  inkLine(ink, [left + width - fold, top, left + width, top + fold], edge);
  inkLine(ink, [left + width, top + fold, left + width, top + height], edge);
  inkLine(ink, [left + width, top + height, left, top + height], edge);
  inkLine(ink, [left, top + height, left, top], edge);
  for (let k = 0; k < 12; k += 1) {
    inkBox(ink, [left + 3 + (k % 3) * 4, top + 7 + Math.floor(k / 3) * 3, 2, 1], cell);
  }
}

function drawPose(ink: Ink, crane: Crane, pose: Pose, sway: number): void {
  const hookX = pose.trolley + (pose.load ? sway : 0);
  inkBox(ink, [pose.trolley - 3, crane.top + 1, 6, 1], STEEL);
  inkLine(ink, [pose.trolley, crane.top + 2, hookX, pose.hook], CABLE);
  inkBox(ink, [hookX - 1, pose.hook - 1, 2, 2], STEEL);
  if (pose.load?.kind === 'beam') drawBeam(ink, hookX, pose.hook, pose.load);
  if (pose.load?.kind === 'sheet') drawSheet(ink, hookX, pose.hook, pose.load.cover);
}

/** The next beam, back on top of the stack while the crane waits or comes back for it. */
function drawWaiting(ink: Ink, crane: Crane, frame: SiteFrame): void {
  const lift = frame.lifts[frame.layout.cranes.indexOf(crane)];
  // Back on the stack until the hook takes it, and again as the hook comes back for the next.
  const waiting = lift && lift.t >= 0.14 ? smooth((lift.t - 0.79) / 0.21) : 1;
  if (waiting <= 0 || frame.sheet) return;
  const height = 2 * frame.half;
  drawBeamEnd(ink, [crane.pickup, stackTop(frame.layout, frame.half) - height], height, {
    cover: STACK.cover * waiting,
    hue: 'glacial',
  });
}

/** Two integers hashed into [0, 1). */
function hash(x: number, y: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** A warning light's blink: on about a second in every 2.2, easing on and off. */
function blink(time: number, offset: number): number {
  const p = (((time / 2.2 + offset) % 1) + 1) % 1;
  return smooth(p / 0.06) * (1 - smooth((p - 0.34) / 0.08));
}

/** A light two pixels across with a faint ring of glow. */
function drawLight(ink: Ink, [x, y]: readonly [number, number], paint: Paint): void {
  if (paint.cover <= 0.01) return;
  inkBox(ink, [x - 2, y - 2, 4, 4], { cover: paint.cover * 0.22, hue: paint.hue });
  inkBox(ink, [x - 1, y - 1, 1, 1], paint);
}

/** The welder fixing a beam just landed: a flicker at its end and a few sparks falling. */
function drawWeld(ink: Ink, frame: SiteFrame, lift: { bar: BarPlace; t: number }): void {
  const f = (lift.t - LANDS) / 0.2;
  if (f < 0 || f >= 1) return;
  const [x, y] = [lift.bar.left + 2, lift.bar.middle - lift.bar.half - 1];
  const flicker = 0.5 + 0.5 * hash(Math.floor(frame.time * 24), 7);
  if (f < 0.6) drawLight(ink, [x, y], { cover: flicker, hue: 'polar' });
  for (let k = 0; k < 3; k += 1) {
    const fall = f - 0.08 * k;
    if (fall <= 0) continue;
    inkMark(ink, x + (k - 1) * 5 * fall, y + 16 * fall * fall, { cover: 1 - fall, hue: 'polar' });
  }
}

function drawLights(ink: Ink, frame: SiteFrame): void {
  frame.layout.cranes.forEach((crane, k) => {
    const side = Math.sign(crane.tip - crane.mast);
    drawLight(ink, [crane.mast, crane.peak - 1], {
      cover: blink(frame.time, 0.37 * k),
      hue: 'racing',
    });
    drawLight(ink, [crane.tip, crane.top - 2], {
      cover: blink(frame.time, 0.37 * k + 0.5),
      hue: 'racing',
    });
    inkBox(ink, [side > 0 ? crane.mast + 8 : crane.mast - 9, crane.top + 3, 2, 2], {
      cover: 0.75,
      hue: 'polar',
    });
  });
  frame.lifts.forEach((lift) => {
    if (lift) drawWeld(ink, frame, lift);
  });
}

let moving: Ink | null = null;

/**
 * The site for this moment on a stage `columns` by `rows` CSS pixels: what stands still, the
 * cranes' moving parts over it, and their lights. The layer is reused by the next drawing.
 */
export function drawSite(frame: SiteFrame, columns: number, rows: number): Ink {
  const base = stillInk(frame.layout, columns, rows, frame.half);
  if (moving?.columns !== columns || moving.rows !== rows) moving = inkOf(columns, rows);
  moving.cover.set(base.cover);
  moving.hue.set(base.hue);
  const ink = moving;
  frame.layout.cranes.forEach((crane, index) => {
    drawWaiting(ink, crane, frame);
    drawPose(ink, crane, poseOf(frame, index), 1.2 * Math.sin(frame.time * 1.9 + index));
  });
  drawLights(ink, frame);
  return ink;
}
