import { orderedThreshold } from '@/shared/lib/dither';
import { readPalette, type GrainPalette, type Rgb } from '@/shared/lib/grain-palette';

/**
 * The grain horizon at the foot of the conversation, see components/grain-horizon.tsx: the site
 * of the work, low along the bottom of the screen and drawn in the orb's grain. Left of the middle
 * stands Torre Alba Norte, closed in up its lower floors and a bare frame above, its tower crane
 * lifting a beam from the stack to the top slab and coming back for the next. Right of the middle
 * a lower frame rises beside a smaller crane, and farther out older blocks fade into the distance.
 * The middle is left to a line of dust on the horizon, under the conversation.
 *
 * Each anchor has its own part: the structures are Glacial grain, ordered like the orb's (8 x 8
 * Bayer, a dot per CSS pixel at most); lit windows are Polar, glowing and dimming; the cranes'
 * warning lights are Racing and blink, and a welder's sparks fall from the top slab now and then.
 *
 * Small lives keep it going: a flock crosses the sky every half minute, beating and gliding; two
 * birds sit on the tower crane's jib, turning about; hands at work, Polar dots, walk the top slab
 * and a floor of the frame; the hook swings a little under its trolley. Typing makes the crane
 * work faster and stirs the dust; a question sent runs a pulse of light along the horizon line
 * and startles the birds off the jib, to come back and settle a quarter of a minute later.
 */

/** The three anchors as the canvas paints them: Polar (the text colour), Glacial and Racing. */
export type HorizonPalette = GrainPalette;

export type HorizonFrame = {
  /** Seconds since the horizon started: the dust's drift, the lights and the second crane. */
  time: number;
  /** Seconds of work the tower crane has done; typing makes it work faster. */
  work: number;
  /** 0 to 1, how stirred by typing: the dust rises a little. */
  stir: number;
  /** 0 to 1 through the pulse of a question sent, from the middle out; null without one. */
  surge: number | null;
  /** Seconds since a question startled the birds off the jib, while they are away; else null. */
  startled: number | null;
};

/** A frame of pixels and its density, in device pixels per CSS pixel. */
type HorizonCanvas = {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  ratio: number;
};

/** Seconds the tower crane takes to set a beam on the tower and come back for the next. */
export const LIFT_SECONDS = 18;

/** Seconds startled birds stay off the jib: out, away and back to sit. */
export const STARTLED_SECONDS = 16.5;

/** What a horizon held still shows: the crane carrying its beam over the tower, birds sitting. */
export const STILL_FRAME: HorizonFrame = {
  time: 0,
  work: LIFT_SECONDS * 0.55,
  stir: 0,
  surge: null,
  startled: null,
};

/* The site is laid out in CSS pixels at full size: x from the middle, y up from the horizon. */

/** Torre Alba Norte: its edges, its floors, and how many of them are closed in. */
const TOWER = { left: -330, right: -238, floor: 8, floors: 12, closed: 8 };
/** The lower frame right of the middle. */
const FRAME = { left: 150, right: 300, floor: 9, floors: 6 };

type Crane = { mast: number; top: number; jib: number; counter: number; peak: number };
/** The tower crane by the tower, its jib reaching back over it, and the smaller one by the frame. */
const CRANES: readonly [Crane, Crane] = [
  { mast: -196, top: 112, jib: -371, counter: -138, peak: 128 },
  { mast: 334, top: 84, jib: 176, counter: 372, peak: 96 },
];

/** Older blocks in the distance: left edge, width and height. */
const DISTANT: readonly (readonly [number, number, number])[] = [
  [-566, 46, 34],
  [-512, 36, 24],
  [420, 52, 40],
  [478, 38, 28],
];

/** The site's full size; a smaller band draws it smaller, down to a little over half. */
const SITE_WIDTH = 1180;
const SITE_HEIGHT = 134;
const SMALLEST = 0.55;
/** The dust's patches scale its light from 0.55 to this. */
const RELIEF_MAX = 1.45;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function fade(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Three integers hashed into [0, 1). */
function hash(x: number, y: number, z: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x2f0b3c4d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in [0, 1). */
function noise(x: number, y: number, z: number): number {
  const [ix, iy, iz] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [fx, fy, fz] = [fade(x - ix), fade(y - iy), fade(z - iz)];
  const layer = (k: number) =>
    lerp(
      lerp(hash(ix, iy, k), hash(ix + 1, iy, k), fx),
      lerp(hash(ix, iy + 1, k), hash(ix + 1, iy + 1, k), fx),
      fy,
    );
  return lerp(layer(iz), layer(iz + 1), fz);
}

/* Shapes: a line from (x0, y0) to (x1, y1), or a box w by h from (x, y), and how much is grain. */
type Line = readonly [x0: number, y0: number, x1: number, y1: number, cover: number];
type Box = readonly [x: number, y: number, w: number, h: number, cover: number];
type Shapes = { lines: Line[]; boxes: Box[] };

/** The tower: closed floors behind a light screen of glass, an open frame above, rebar on top. */
function towerShapes({ lines, boxes }: Shapes): void {
  const { left, right, floor, floors, closed } = TOWER;
  const top = floor * floors;
  lines.push([left, 0, left, top, 0.9], [right, 0, right, top, 0.9]);
  for (let k = 1; k <= floors; k += 1) {
    lines.push([left, k * floor, right, k * floor, k <= closed ? 0.5 : 0.8]);
  }
  boxes.push([left, 0, right - left, closed * floor, 0.14]);
  for (let x = left + 23; x < right; x += 23) lines.push([x, closed * floor, x, top, 0.75]);
  for (let x = left + 2; x < right; x += 4) lines.push([x, top, x, top + 3, 0.45]);
}

/** The lower frame: slabs and columns, with two floors of formwork. */
function frameShapes({ lines, boxes }: Shapes): void {
  const { left, right, floor, floors } = FRAME;
  for (let k = 1; k <= floors; k += 1) lines.push([left, k * floor, right, k * floor, 0.7]);
  for (let x = left; x <= right; x += 25) lines.push([x, 0, x, floor * floors, 0.7]);
  boxes.push([left, floor * 2, 50, floor, 0.2], [left + 75, floor * 3, 50, floor, 0.2]);
}

/** A crane's lattice: a mast of two chords, then a jib and a counter-jib, all zigzag braced. */
function latticeShapes({ lines }: Shapes, { mast, top, jib, counter }: Crane): void {
  lines.push([mast - 3, 0, mast - 3, top, 0.85], [mast + 3, 0, mast + 3, top, 0.85]);
  for (let y = 0, k = 0; y < top; y += 6, k += 1) {
    lines.push(k % 2 ? [mast + 3, y, mast - 3, y + 6, 0.45] : [mast - 3, y, mast + 3, y + 6, 0.45]);
  }
  for (const end of [jib, counter]) {
    const step = Math.sign(end - mast) * 5;
    lines.push([mast, top, end, top, 0.8], [mast, top + 4, end, top + 4, 0.8]);
    for (let x = mast, k = 0; Math.abs(end - x) >= 5; x += step, k += 1) {
      lines.push(k % 2 ? [x, top, x + step, top + 4, 0.4] : [x, top + 4, x + step, top, 0.4]);
    }
  }
}

/** A crane: its lattice, cab and counterweight, and the peak whose pendants hold the jibs. */
function craneShapes(shapes: Shapes, crane: Crane): void {
  const { mast, top, jib, counter, peak } = crane;
  latticeShapes(shapes, crane);
  shapes.boxes.push([mast - 5, top - 8, 10, 8, 0.55], [counter - 12, top - 7, 12, 7, 0.7]);
  shapes.lines.push(
    [mast, top + 4, mast, peak, 0.8],
    [mast, peak, mast + (jib - mast) * 0.7, top + 4, 0.35],
    [mast, peak, counter, top + 4, 0.35],
  );
}

/** Older blocks in the distance: faint, their roofs and sides drawn a little firmer. */
function distantShapes({ lines, boxes }: Shapes): void {
  for (const [left, width, height] of DISTANT) {
    boxes.push([left, 0, width, height, 0.08]);
    lines.push(
      [left, height, left + width, height, 0.3],
      [left, 0, left, height, 0.22],
      [left + width, 0, left + width, height, 0.22],
    );
  }
}

/** Everything on the site that stands still, and the ground it stands on. */
function siteShapes(): Shapes {
  const shapes: Shapes = { lines: [[-580, 0, 580, 0, 0.35]], boxes: [] };
  distantShapes(shapes);
  towerShapes(shapes);
  frameShapes(shapes);
  for (const crane of CRANES) craneShapes(shapes, crane);
  return shapes;
}

/** The band in cells of a CSS pixel: its middle, its horizon row, the site's scale and cover. */
type Raster = {
  columns: number;
  rows: number;
  middle: number;
  ground: number;
  scale: number;
  cover: Float32Array;
};

function cellOf(raster: Raster, x: number, y: number): [number, number] {
  return [raster.middle + x * raster.scale, raster.ground - y * raster.scale];
}

function mark(raster: Raster, column: number, row: number, cover: number): void {
  if (column < 0 || row < 0 || column >= raster.columns || row >= raster.rows) return;
  const at = row * raster.columns + column;
  raster.cover[at] = Math.max(raster.cover[at] ?? 0, cover);
}

function drawLine(raster: Raster, [x0, y0, x1, y1, cover]: Line): void {
  const [c0, r0] = cellOf(raster, x0, y0);
  const [c1, r1] = cellOf(raster, x1, y1);
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0))));
  for (let s = 0; s <= steps; s += 1) {
    mark(raster, Math.round(lerp(c0, c1, s / steps)), Math.round(lerp(r0, r1, s / steps)), cover);
  }
}

function drawBox(raster: Raster, [x, y, w, h, cover]: Box): void {
  const [c0, r1] = cellOf(raster, x, y);
  const [c1, r0] = cellOf(raster, x + w, y + h);
  for (let row = Math.round(r0); row <= Math.round(r1); row += 1) {
    for (let column = Math.round(c0); column <= Math.round(c1); column += 1) {
      mark(raster, column, row, cover);
    }
  }
}

function drawShapes(raster: Raster, { lines, boxes }: Shapes): void {
  for (const box of boxes) drawBox(raster, box);
  for (const line of lines) drawLine(raster, line);
}

let site: { key: string; raster: Raster } | null = null;

/** The site standing still in a band `columns` by `rows` cells, drawn once and kept. */
function siteFor(columns: number, rows: number): Raster {
  const key = `${columns}x${rows}`;
  if (site?.key === key) return site.raster;
  const scale = Math.min(Math.max(SMALLEST, columns / SITE_WIDTH), 1, (rows - 4) / SITE_HEIGHT);
  const cover = new Float32Array(columns * rows);
  const raster: Raster = { columns, rows, middle: columns / 2, ground: rows - 2, scale, cover };
  drawShapes(raster, siteShapes());
  site = { key, raster };
  return raster;
}

type Lift = { trolley: number; hook: number; beam: number };

/** The lift through a cycle: share of it, trolley x, hook height and how much of the beam shows. */
const LIFT: readonly (readonly [number, number, number, number])[] = [
  [0, -214, 8, 0],
  [0.08, -214, 8, 1],
  [0.38, -214, 109, 1],
  [0.6, -286, 109, 1],
  [0.68, -286, 104, 1],
  [0.74, -286, 104, 0],
  [0.88, -214, 64, 0],
  [1, -214, 8, 0],
];

/**
 * The tower crane `work` seconds in: its trolley, its hook and how much of the beam shows. It
 * slings a beam at the stack by its mast, lifts it clear of the tower, runs it out over it, sets
 * it on the top slab and comes back for the next, easing in and out of every move.
 */
export function liftAt(work: number): Lift {
  const t = (((work / LIFT_SECONDS) % 1) + 1) % 1;
  const next = Math.max(
    1,
    LIFT.findIndex(([at]) => at >= t),
  );
  const [t0, x0, y0, b0] = LIFT[next - 1] ?? [0, -214, 8, 0];
  const [t1, x1, y1, b1] = LIFT[next] ?? [1, -214, 8, 0];
  const k = smoothstep(0, 1, (t - t0) / Math.max(1e-6, t1 - t0));
  return { trolley: lerp(x0, x1, k), hook: lerp(y0, y1, k), beam: lerp(b0, b1, k) };
}

/** The tower crane's trolley, its hook on its line, swinging a little, and the beam slung from it. */
function liftShapes(work: number): Shapes {
  const { trolley: x, hook, beam } = liftAt(work);
  const top = CRANES[0].top;
  const swung = x + 1.5 * Math.sin(work * 1.9);
  const shapes: Shapes = {
    lines: [[x, top - 2, swung, hook, 0.7]],
    boxes: [
      [x - 3, top - 2, 6, 2, 0.85],
      [swung - 1, hook - 2, 2, 2, 0.9],
    ],
  };
  if (beam > 0.01) {
    shapes.boxes.push([swung - 9, hook - 7, 18, 2, 0.9 * beam]);
    shapes.lines.push([swung, hook - 2, swung - 8, hook - 5, 0.5 * beam]);
    shapes.lines.push([swung, hook - 2, swung + 8, hook - 5, 0.5 * beam]);
  }
  return shapes;
}

/** The smaller crane's trolley runs slowly out and back, its empty hook bobbing. */
function trolleyShapes(time: number): Shapes {
  const { mast, top, jib } = CRANES[1];
  const x = lerp(mast - 26, jib + 14, 0.5 + 0.5 * Math.sin((time * 2 * Math.PI) / 26));
  const hook = 44 + 8 * Math.sin((time * 2 * Math.PI) / 19);
  return {
    lines: [[x, top - 2, x, hook, 0.6]],
    boxes: [
      [x - 3, top - 2, 6, 2, 0.85],
      [x - 1, hook - 2, 2, 2, 0.9],
    ],
  };
}

let moving: Float32Array | null = null;

/** The site's cover for this moment: what stands still, with the cranes' moving parts on it. */
function frameCover(raster: Raster, frame: HorizonFrame): Float32Array {
  if (moving?.length !== raster.cover.length) moving = new Float32Array(raster.cover.length);
  moving.set(raster.cover);
  const now: Raster = { ...raster, cover: moving };
  drawShapes(now, liftShapes(frame.work));
  drawShapes(now, trolleyShapes(frame.time));
  return moving;
}

/** A light on the site: where, in which anchor, how lit, its size in CSS pixels, and any glow. */
type Light = {
  x: number;
  y: number;
  hue: keyof HorizonPalette;
  alpha: number;
  size: number;
  glow: boolean;
};

/** Lit windows: a scatter over the tower's closed floors, and a few in the distant blocks. */
const WINDOWS: readonly (readonly [number, number])[] = [
  ...Array.from({ length: 9 }, (_, k): readonly [number, number] => [
    TOWER.left + 5 + Math.floor(hash(k, 0, 22) * (TOWER.right - TOWER.left - 10)),
    Math.floor(hash(k, 0, 21) * TOWER.closed) * TOWER.floor + TOWER.floor / 2,
  ]),
  [-548, 22],
  [440, 30],
  [492, 12],
];

/** A warning light's blink: on for about a second in every 2.2, easing on and off. */
function blink(time: number, offset: number): number {
  const p = (((time / 2.2 + offset) % 1) + 1) % 1;
  return smoothstep(0, 0.06, p) * (1 - smoothstep(0.34, 0.42, p));
}

/** A welder on the tower's top slab: a flicker every seven seconds, a few sparks falling from it. */
function weldLights(time: number): Light[] {
  const p = time / 7 - Math.floor(time / 7);
  const [x, y] = [TOWER.left + 64, TOWER.floor * TOWER.floors + 1];
  const lights: Light[] = [];
  if (p < 0.12) {
    const alpha = 0.45 + 0.55 * hash(Math.floor(time * 24), 0, 31);
    lights.push({ x, y, hue: 'polar', alpha, size: 1.5, glow: false });
  }
  for (let i = 0; i < 3; i += 1) {
    const fall = (p - 0.02 * i) / 0.16;
    if (fall <= 0 || fall >= 1) continue;
    const spark = { x: x + (i - 1) * 4 * fall, y: y - 18 * fall * fall, alpha: 1 - fall };
    lights.push({ ...spark, hue: 'racing', size: 1, glow: false });
  }
  return lights;
}

/** Every light on the site at this moment. */
function lightsAt(time: number): Light[] {
  const windows = WINDOWS.map(([x, y], k): Light => {
    const glow = 0.5 + 0.5 * Math.sin(time * (0.3 + 0.6 * hash(k, 0, 23)) + 6.28 * hash(k, 0, 24));
    return { x, y, hue: 'polar', alpha: 0.25 + 0.75 * glow, size: 1, glow: false };
  });
  const warnings = CRANES.flatMap(({ mast, top, jib, peak }, k): Light[] => [
    { x: mast, y: peak + 2, hue: 'racing', alpha: blink(time, 0.37 * k), size: 2, glow: true },
    { x: jib, y: top + 5, hue: 'racing', alpha: blink(time, 0.37 * k + 0.5), size: 2, glow: true },
  ]);
  return [...windows, ...warnings, ...weldLights(time)];
}

type Dot = readonly [number, number];

/** A small life on the site: its place, and its dots in CSS pixels from there, y up. */
export type Figure = {
  x: number;
  y: number;
  dots: readonly Dot[];
  hue: keyof HorizonPalette;
  alpha: number;
};

/** A bird's wings, up, level and down, and a bird sitting, facing right. */
const UP: readonly Dot[] = [
  [-2, 2],
  [-1, 1],
  [0, 0],
  [1, 1],
  [2, 2],
];
const LEVEL: readonly Dot[] = [
  [-2, 1],
  [-1, 0],
  [0, 0],
  [1, 0],
  [2, 1],
];
const DOWN: readonly Dot[] = [
  [-2, -1],
  [-1, 0],
  [0, 0],
  [1, 0],
  [2, -1],
];
const BEATS = [UP, LEVEL, DOWN, LEVEL];
const SITTING: readonly Dot[] = [
  [-1, 0],
  [0, 0],
  [1, 0],
  [1, 1],
];
/** A worker standing: a column of three dots. */
const STANDING: readonly Dot[] = [
  [0, 0],
  [0, 1],
  [0, 2],
];

/** A flying bird's wings: it beats them, up, level, down, level, and now and then glides. */
function wingsAt(time: number, k: number): readonly Dot[] {
  if (Math.sin(time * 0.9 + k * 1.7) > 0.4) return LEVEL;
  return BEATS[Math.floor(time * 7 + k * 2.3) % 4] ?? LEVEL;
}

/** A flock crosses the sky every 34 seconds, one way or the other, each bird a little behind. */
const FLOCK_SECONDS = 34;
const FLOCK: readonly Dot[] = [
  [0, 0],
  [9, 4],
  [17, -2],
  [26, 3],
];

/** The flock as it crosses, `reach` units out to each side of the middle; none between crossings. */
function flockAt(time: number, reach: number): Figure[] {
  const crossing = Math.floor(time / FLOCK_SECONDS);
  const across = (time / FLOCK_SECONDS - crossing) / 0.8;
  if (across >= 1) return [];
  const way = hash(crossing, 0, 41) < 0.5 ? 1 : -1;
  const lead = way * lerp(-reach, reach, across);
  const height = 96 + 12 * hash(crossing, 0, 42) + 4 * Math.sin(across * 3 * Math.PI);
  return FLOCK.map(([behind, above], k): Figure => {
    const dots = wingsAt(time, k);
    return { x: lead - way * behind, y: height + above, dots, hue: 'glacial', alpha: 0.95 };
  });
}

/** Where the two birds sit on the tower crane's jib, near its tip. */
const PERCHES = [-338, -351];

/** How far off a startled bird is, 0 on its perch to 1 past the band's end; null while it is gone. */
function flightOf(startled: number, k: number): number | null {
  // The second bird goes a moment after the first.
  const since = Math.max(0, startled - 0.15 * k);
  if (since < 2.5) return smoothstep(0, 1, since / 2.5);
  if (since < 12.5) return null;
  return 1 - smoothstep(0, 1, (since - 12.5) / 3.5);
}

/**
 * The birds on the jib: sitting, each turning about now and then; once startled, flying off to
 * the left past the band's end, low over the tower so they stay in the band, away a while, and
 * back the same way to sit.
 */
function perchedAt(time: number, startled: number | null): Figure[] {
  const y = CRANES[0].top + 5;
  return PERCHES.flatMap((x, k): Figure[] => {
    if (startled === null) {
      const facing = hash(Math.floor(time / 6 + k * 0.5), k, 43) < 0.5 ? 1 : -1;
      const dots = SITTING.map(([dx, dy]): Dot => [dx * facing, dy]);
      return [{ x, y, dots, hue: 'glacial', alpha: 0.95 }];
    }
    const flight = flightOf(startled, k);
    if (flight === null) return [];
    const [dx, dy] = [380 * flight ** 1.4, 10 * Math.sin(flight * Math.PI)];
    return [{ x: x - dx, y: y + dy, dots: wingsAt(time * 1.6, k), hue: 'glacial', alpha: 0.95 }];
  });
}

/** The birds: the flock crossing, `reach` units out to each side, and the two on the jib. */
export function birdsAt(frame: HorizonFrame, reach: number): Figure[] {
  return [...perchedAt(frame.time, frame.startled), ...flockAt(frame.time, reach)];
}

/** Hands at work: two on the tower's top slab and one on the frame's third floor. */
const WORKERS: readonly (readonly [from: number, to: number, y: number, period: number])[] = [
  [-322, -272, TOWER.floor * TOWER.floors + 1, 23],
  [-298, -248, TOWER.floor * TOWER.floors + 1, 31],
  [162, 236, FRAME.floor * 3 + 1, 27],
];

/** The workers, each walking its stretch of floor out and back, pausing at each end. */
export function workersAt(time: number): Figure[] {
  return WORKERS.map(([from, to, y, period], k): Figure => {
    const leg = Math.abs(((((time / period + 0.3 * k) % 1) + 1) % 1) * 2 - 1);
    const x = lerp(from, to, smoothstep(0.12, 0.88, leg));
    return { x, y, dots: STANDING, hue: 'polar', alpha: 0.9 };
  });
}

function plot(canvas: HorizonCanvas, at: [number, number], color: Rgb, alpha: number): void {
  const [x, y] = at;
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
  canvas.pixels.set(
    [color[0], color[1], color[2], Math.round(alpha * 255)],
    (y * canvas.width + x) * 4,
  );
}

function onRing(dx: number, dy: number, across: number): boolean {
  return dx === 0 || dy === 0 || dx === across - 1 || dy === across - 1;
}

/** Paints a light as a square of its colour, with a ring of glow a device pixel wide if it has one. */
function paintLight(canvas: HorizonCanvas, raster: Raster, light: Light, palette: HorizonPalette) {
  if (light.alpha < 0.03) return;
  const [column, row] = cellOf(raster, light.x, light.y);
  const ring = light.glow ? 1 : 0;
  const across = Math.max(1, Math.round(light.size * canvas.ratio)) + 2 * ring;
  const left = Math.round(column * canvas.ratio - across / 2);
  const top = Math.round(row * canvas.ratio - across / 2);
  for (let dy = 0; dy < across; dy += 1) {
    for (let dx = 0; dx < across; dx += 1) {
      const dim = ring > 0 && onRing(dx, dy, across) ? 0.3 : 1;
      plot(canvas, [left + dx, top + dy], palette[light.hue], light.alpha * dim);
    }
  }
}

/** Paints a figure dot by dot, each dot a CSS pixel square. */
function paintFigure(
  canvas: HorizonCanvas,
  raster: Raster,
  figure: Figure,
  palette: HorizonPalette,
) {
  const [column, row] = cellOf(raster, figure.x, figure.y);
  const size = Math.max(1, Math.round(canvas.ratio));
  for (const [dx, dy] of figure.dots) {
    const [x, y] = [
      Math.round((column + dx) * canvas.ratio),
      Math.round((row - dy) * canvas.ratio),
    ];
    for (let i = 0; i < size * size; i += 1) {
      const at: [number, number] = [x + (i % size), y + Math.floor(i / size)];
      plot(canvas, at, palette[figure.hue], figure.alpha);
    }
  }
}

/** The pulse of a question sent: a crest that runs from the middle to both ends and fades. */
function surgeAt(u: number, surge: number | null): number {
  if (surge === null) return 0;
  const crest = (Math.abs(u) - surge * 1.1) / 0.14;
  return 0.9 * (1 - surge) * Math.exp(-crest * crest);
}

/**
 * The dust's light at (u, h): u runs from -1 to 1 along the horizon, h counts reaches up from its
 * line. It is thin, fullest in the middle, breathes, and carries the pulse of a question sent.
 */
export function dustLight(u: number, h: number, frame: HorizonFrame): number {
  const side = smoothstep(1, 0.15, Math.abs(u));
  const breath = 0.9 + 0.1 * Math.sin((frame.time * 2 * Math.PI) / 6.5);
  return Math.exp(-h) * (0.3 * side * breath + surgeAt(u, frame.surge));
}

/** A dust cell's dot: lit as its light, in drifting patches, passes the cell's own threshold. */
function dustAlpha(column: number, row: number, light: number, time: number): number {
  const threshold = hash(column, row, 1);
  if (light * RELIEF_MAX <= threshold) return 0;
  const relief = 0.55 + 0.9 * noise(column / 24 - time * 0.3, row / 10, time * 0.1);
  return smoothstep(threshold, threshold + 0.06, light * relief);
}

/** The dust on the horizon line, a dot per cell at a random place in it, like the orb's halo. */
function paintDust(canvas: HorizonCanvas, raster: Raster, frame: HorizonFrame, color: Rgb) {
  const reach = 5 + 4 * frame.stir;
  for (let row = Math.max(0, Math.floor(raster.ground - 3 * reach)); row < raster.rows; row += 1) {
    const height = Math.max(0, raster.ground - row) / reach;
    for (let column = 0; column < raster.columns; column += 1) {
      const light = dustLight((column / raster.columns) * 2 - 1, height, frame);
      const alpha = dustAlpha(column, row, light, frame.time);
      if (alpha < 0.02) continue;
      const x = Math.round(column * canvas.ratio) + Math.floor(hash(column, row, 2) * canvas.ratio);
      plot(canvas, [x, Math.round(row * canvas.ratio)], color, alpha);
    }
  }
}

/** Lights the site's grain wherever its cover passes the ordered threshold. */
function paintSite(canvas: HorizonCanvas, raster: Raster, cover: Float32Array, color: Rgb) {
  for (let row = 0; row < raster.rows; row += 1) {
    for (let column = 0; column < raster.columns; column += 1) {
      const value = cover[row * raster.columns + column] ?? 0;
      if (value <= orderedThreshold(column, row)) continue;
      plot(canvas, [Math.round(column * canvas.ratio), Math.round(row * canvas.ratio)], color, 1);
    }
  }
}

/** Paints one frame of the horizon into the pixels, clearing what was there. */
export function paintHorizon(
  canvas: HorizonCanvas,
  frame: HorizonFrame,
  palette: HorizonPalette,
): void {
  canvas.pixels.fill(0);
  const columns = Math.round(canvas.width / canvas.ratio);
  const raster = siteFor(columns, Math.round(canvas.height / canvas.ratio));
  paintDust(canvas, raster, frame, palette.glacial);
  paintSite(canvas, raster, frameCover(raster, frame), palette.glacial);
  // The flock flies in from beyond either end of the band.
  const reach = raster.middle / raster.scale + 40;
  for (const figure of [...workersAt(frame.time), ...birdsAt(frame, reach)]) {
    paintFigure(canvas, raster, figure, palette);
  }
  for (const light of lightsAt(frame.time)) paintLight(canvas, raster, light, palette);
}

/** What the conversation can tell the horizon. */
export type HorizonHandle = {
  /** A key was typed. */
  stir: () => void;
  /** A question was sent. */
  surge: () => void;
};

/** Seconds a stir takes to settle (to a third), and a pulse to run its course. */
const STIR_SECONDS = 0.9;
const SURGE_SECONDS = 0.9;
/** The site moves slowly, so 30 frames a second are plenty. */
const FRAME_MS = 1000 / 30;

/** Seconds since `start`, while fewer than `length` have passed; null before or after that. */
function elapsed(start: number | null, time: number, length: number): number | null {
  if (start === null) return null;
  const since = time - start;
  return since < length ? since : null;
}

/** Draws one horizon and keeps it moving while it is allowed to move and on screen. */
class Horizon implements HorizonHandle {
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly scheme = window.matchMedia('(prefers-color-scheme: dark)');
  private readonly resize?: ResizeObserver;
  private readonly visible?: IntersectionObserver;
  private readonly start = performance.now();
  private palette: HorizonPalette;
  private image: ImageData | null = null;
  private ratio = 1;
  private onScreen = true;
  private stirred = 0;
  /** The crane opens part way into a lift, with a beam in the air. */
  private work = LIFT_SECONDS * 0.3;
  /** Seconds into the horizon's life when the last pulse started, and the birds took off. */
  private surgedAt: number | null = null;
  private startledAt: number | null = null;
  private frame = 0;
  private last = 0;
  private painted = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly context: CanvasRenderingContext2D,
  ) {
    this.palette = readPalette(canvas, context);
    this.motion.addEventListener('change', this.wake);
    this.scheme.addEventListener('change', this.onScheme);
    if (typeof ResizeObserver !== 'undefined') {
      this.resize = new ResizeObserver(this.fit);
      this.resize.observe(canvas);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      this.visible = new IntersectionObserver(([entry]) => {
        this.onScreen = entry?.isIntersecting ?? true;
        this.wake();
      });
      this.visible.observe(canvas);
    }
    this.fit();
  }

  stir(): void {
    if (!this.animated()) return;
    this.stirred = Math.min(1, this.stirred + 0.35);
    this.wake();
  }

  surge(): void {
    if (!this.animated()) return;
    const time = this.seconds(performance.now());
    this.surgedAt = time;
    // The birds on the jib take off, unless they are away already.
    this.startledAt ??= time;
    this.wake();
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.motion.removeEventListener('change', this.wake);
    this.scheme.removeEventListener('change', this.onScheme);
    this.resize?.disconnect();
    this.visible?.disconnect();
  }

  private animated(): boolean {
    return !this.motion.matches && this.onScreen;
  }

  private seconds(now: number): number {
    return (now - this.start) / 1000;
  }

  /** Matches the canvas to its box, one pixel per device pixel, and paints it at once. */
  private fit = (): void => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const box = this.canvas.getBoundingClientRect();
    const width = Math.round(box.width * ratio);
    const height = Math.round(box.height * ratio);
    if (width < 2 || height < 2) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.ratio = ratio;
    this.image = this.context.createImageData(width, height);
    this.paint(this.animated() ? this.now(performance.now()) : STILL_FRAME);
    this.wake();
  };

  /** Starts the loop, or holds a still frame while it may not move. */
  private wake = (): void => {
    if (this.frame) return;
    if (!this.animated()) {
      if (this.motion.matches) this.paint(STILL_FRAME);
      return;
    }
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  };

  private tick = (now: number): void => {
    this.frame = 0;
    const seconds = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    // Typing makes the crane work faster; the stir settles back.
    this.work += seconds * (1 + 1.5 * this.stirred);
    this.stirred *= Math.exp(-seconds / STIR_SECONDS);
    if (now - this.painted >= FRAME_MS - 1) {
      this.painted = now;
      this.paint(this.now(now));
    }
    if (this.animated()) this.frame = requestAnimationFrame(this.tick);
  };

  /** The frame for this moment; a pulse that has run its course, or birds back on the jib, are let go. */
  private now(now: number): HorizonFrame {
    const time = this.seconds(now);
    const surge = elapsed(this.surgedAt, time, SURGE_SECONDS);
    const startled = elapsed(this.startledAt, time, STARTLED_SECONDS);
    if (surge === null) this.surgedAt = null;
    if (startled === null) this.startledAt = null;
    const pulse = surge === null ? null : surge / SURGE_SECONDS;
    return { time, work: this.work, stir: this.stirred, surge: pulse, startled };
  }

  private onScheme = (): void => {
    this.palette = readPalette(this.canvas, this.context);
    if (!this.frame) this.paint(this.animated() ? this.now(performance.now()) : STILL_FRAME);
  };

  private paint(frame: HorizonFrame): void {
    const image = this.image;
    if (!image) return;
    const { data: pixels, width, height } = image;
    paintHorizon({ pixels, width, height, ratio: this.ratio }, frame, this.palette);
    this.context.putImageData(image, 0, 0);
    // The first frame painted fades the horizon in (globals.css).
    if (this.canvas.dataset.render === undefined) this.canvas.dataset.render = '';
  }
}

/** Starts a horizon on the canvas; null where it cannot draw, such as without a 2D context. */
export function mountHorizon(
  canvas: HTMLCanvasElement,
): (HorizonHandle & { dispose(): void }) | null {
  // jsdom has no 2D canvas at all.
  if (typeof CanvasRenderingContext2D === 'undefined') return null;
  const context = canvas.getContext('2d');
  if (!context) return null;
  return new Horizon(canvas, context);
}
