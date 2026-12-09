import { orderedThreshold } from '@/shared/lib/dither';
import { readPalette, type GrainPalette, type Rgb } from '@/shared/lib/grain-palette';
import { activityEndDay, isCritical, type WorkProgram } from '../model/program';

/**
 * The grain Gantt of the Programa's first step (DEC-028), see components/grain-stage.tsx: the
 * orb's grain (8 x 8 Bayer, a dot per CSS pixel) painting a program in the making. Its bars paint
 * themselves like the Excel's filled cells, the critical ones in Racing and the rest in Glacial,
 * over a faint grid of ten periods; the S-curve traces itself in Polar over them, holds, and it
 * all dissolves grain by grain to start again a little different.
 *
 * It answers the upload: a file dragged over it pulls the grain towards the pointer; while the
 * file is read a band of light sweeps the bars; and once it is read the bars move to where the
 * program's own activities are, before the reading step draws the real Gantt.
 */

/** A bar of the stage: where it starts and ends across the calendar (0 to 1), and if critical. */
export type StageRow = { from: number; to: number; critical: boolean };

/** The program in the making that the stage paints while it waits for a file. */
export const SKETCH: readonly StageRow[] = [
  { from: 0, to: 0.06, critical: true },
  { from: 0.05, to: 0.18, critical: true },
  { from: 0.16, to: 0.46, critical: true },
  { from: 0.3, to: 0.55, critical: false },
  { from: 0.44, to: 0.72, critical: true },
  { from: 0.62, to: 0.84, critical: false },
  { from: 0.8, to: 0.98, critical: true },
];

const MAX_ROWS = 12;
const PERIODS = 10;

/**
 * The stage's bars for a program read from a file: one per activity, in order, at most `max`
 * evenly picked, the first and the last always among them.
 */
export function stageRows(program: WorkProgram, max = MAX_ROWS): StageRow[] {
  const total = Math.max(1, program.calendar.totalDays);
  const rows = program.activities.map((activity) => ({
    from: (activity.startDay - 1) / total,
    to: Math.min(1, activityEndDay(activity) / total),
    critical: isCritical(activity),
  }));
  if (rows.length <= max) return rows;
  return Array.from({ length: max }, (_, index) => index).flatMap((index) => {
    const row = rows[Math.round((index * (rows.length - 1)) / (max - 1))];
    return row ? [row] : [];
  });
}

/** A bar as painted in a frame: how far its brush has gone (0 to 1) and how present it is. */
type SceneRow = StageRow & { paint: number; alpha: number };

/** What the stage shows at a moment. */
export type Scene = {
  rows: SceneRow[];
  /** Rows laid out down the stage; between two counts while it settles. */
  count: number;
  /** How much of the S-curve is traced, 0 to 1. */
  curve: number;
  /** 1 while shown, down to 0 as it dissolves. */
  fade: number;
  /** Where the reading band is across the calendar, 0 to 1; null while not reading. */
  scan: number | null;
  /** The pointer pulling the grain, in CSS pixels, and how hard (0 to 1). */
  pull: { x: number; y: number; strength: number };
  time: number;
};

/* Seconds of one round of the idle stage: bars paint one after another, the curve traces, it
 * holds, then dissolves. */
const PAINT_START = 0.3;
const PAINT_STAGGER = 0.42;
const PAINT_LENGTH = 1.2;
const CURVE_START = 3.5;
const CURVE_LENGTH = 2.2;
const HOLD_END = 9.4;
const FADE_LENGTH = 1.2;
const CYCLE_SECONDS = 11;
/** Seconds the bars take to settle where the program read puts them, and the pause after. */
const SETTLE_SECONDS = 0.9;
const SETTLED_PAUSE = 0.35;
/** Seconds the reading band takes to cross the stage. */
const SCAN_SECONDS = 1.4;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function ease(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Two integers hashed into [0, 1). */
function hash(x: number, y: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** The sketch as round `round` draws it: each bar nudged a little, so no two rounds match. */
function sketchRound(round: number): StageRow[] {
  return SKETCH.map((row, index) => {
    const from = clamp01(row.from + (hash(index, round) - 0.5) * 0.04);
    const to = clamp01(Math.max(from + 0.03, row.to + (hash(index + 31, round) - 0.5) * 0.04));
    return { ...row, from, to };
  });
}

/** The idle stage `time` seconds after it started. */
export function idleScene(time: number): Pick<Scene, 'rows' | 'count' | 'curve' | 'fade'> {
  const round = Math.floor(time / CYCLE_SECONDS);
  const t = time - round * CYCLE_SECONDS;
  const rows = sketchRound(round).map((row, index) => ({
    ...row,
    paint: ease((t - PAINT_START - index * PAINT_STAGGER) / PAINT_LENGTH),
    alpha: 1,
  }));
  return {
    rows,
    count: rows.length,
    curve: ease((t - CURVE_START) / CURVE_LENGTH),
    fade: 1 - clamp01((t - HOLD_END) / FADE_LENGTH),
  };
}

/** Everything painted: the sketch as the stage holds it still or reads over it. */
export function paintedRows(rows: readonly StageRow[]): SceneRow[] {
  return rows.map((row) => ({ ...row, paint: 1, alpha: 1 }));
}

/** A bar that only one side has: one that grows from its start, or that shrinks into its end. */
function collapsed(row: StageRow, at: 'from' | 'to'): StageRow {
  return { from: row[at], to: row[at], critical: row.critical };
}

/** One bar `s` (0 to 1, eased) of the way from `a` to `b`, either of which may be missing. */
function between(a: StageRow | undefined, b: StageRow | undefined, s: number): SceneRow {
  const start = a ?? (b && collapsed(b, 'from'));
  const end = b ?? (a && collapsed(a, 'to'));
  if (!start || !end) return { from: 0, to: 0, critical: false, paint: 1, alpha: 0 };
  return {
    from: lerp(start.from, end.from, s),
    to: lerp(start.to, end.to, s),
    critical: s < 0.5 ? start.critical : end.critical,
    paint: 1,
    alpha: (a ? 1 : s) * (b ? 1 : 1 - s),
  };
}

/**
 * Bars on their way from `from` to `to`, `t` (0 to 1) of the way: bars both have move and change
 * colour half way; a bar only the target has grows from its start; one only `from` has fades.
 */
export function settleRows(from: readonly StageRow[], to: readonly StageRow[], t: number) {
  const s = ease(t);
  const length = Math.max(from.length, to.length);
  const rows = Array.from({ length }, (_, index) => between(from[index], to[index], s));
  return { rows, count: lerp(from.length, to.length, s) };
}

/** Where a scene's ten period closes sit: the share of the bars' days done by each, 0 to 1. */
export function curvePoints(rows: readonly SceneRow[]): number[] {
  const total = rows.reduce((sum, row) => sum + (row.to - row.from) * row.alpha, 0);
  return Array.from({ length: PERIODS + 1 }, (_, period) => {
    if (total <= 0) return period / PERIODS;
    const at = period / PERIODS;
    const done = rows.reduce(
      (sum, row) =>
        sum +
        clamp01((at - row.from) / Math.max(1e-6, row.to - row.from)) *
          (row.to - row.from) *
          row.alpha,
      0,
    );
    return done / total;
  });
}

type Hue = keyof GrainPalette;

/** The stage's frame in device pixels, and how many of them a CSS pixel spans. */
export type StageCanvas = {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  ratio: number;
};

type Layout = { x0: number; x1: number; y0: number; y1: number; pitch: number; half: number };

function layoutOf(columns: number, rows: number, count: number): Layout {
  const pad = Math.min(64, Math.max(20, columns * 0.05));
  const [y0, y1] = [16, rows - 16];
  const pitch = (y1 - y0) / Math.max(1, count);
  return {
    x0: pad,
    x1: columns - pad,
    y0,
    y1,
    pitch,
    half: Math.max(1.5, Math.min(5, pitch * 0.22)),
  };
}

/** The S-curve traced as far as the scene says, as ink per CSS pixel. */
function traceCurve(scene: Scene, layout: Layout, size: { columns: number; rows: number }) {
  const ink = new Float32Array(size.columns * size.rows);
  const points = curvePoints(scene.rows).map((share, period) => ({
    x: lerp(layout.x0, layout.x1, period / PERIODS),
    y: lerp(layout.y1, layout.y0, share),
  }));
  const mark = (x: number, y: number, value: number) => {
    const [cx, cy] = [Math.round(x), Math.round(y)];
    if (cx < 0 || cy < 0 || cx >= size.columns || cy >= size.rows) return;
    const index = cy * size.columns + cx;
    ink[index] = Math.max(ink[index] ?? 0, value);
  };
  const lengths = points
    .slice(1)
    .map((point, index) =>
      Math.hypot(point.x - (points[index]?.x ?? 0), point.y - (points[index]?.y ?? 0)),
    );
  let budget = scene.curve * lengths.reduce((sum, length) => sum + length, 0);
  points.slice(1).forEach((point, index) => {
    const start = points[index];
    const length = lengths[index] ?? 0;
    if (!start || budget <= 0) return;
    const drawn = Math.min(length, budget);
    budget -= length;
    for (let step = 0; step <= drawn; step += 0.5) {
      const t = length > 0 ? step / length : 0;
      const [x, y] = [lerp(start.x, point.x, t), lerp(start.y, point.y, t)];
      mark(x, y, 1);
      mark(x, y - 1, 0.35);
      mark(x, y + 1, 0.35);
    }
    if (drawn >= length)
      for (let k = 0; k < 9; k += 1)
        mark(point.x + (k % 3) - 1, point.y + Math.floor(k / 3) - 1, 1);
  });
  return ink;
}

/** The grain a bar puts at (x, y): its paint up to the brush front, which is soft. */
function barCover(
  scene: Scene,
  layout: Layout,
  x: number,
  y: number,
): { cover: number; hue: Hue } | null {
  const index = Math.floor((y - layout.y0) / layout.pitch);
  const row = scene.rows[index];
  if (!row || row.alpha <= 0) return null;
  const middle = layout.y0 + layout.pitch * (index + 0.5);
  if (Math.abs(y - middle) > layout.half) return null;
  const left = lerp(layout.x0, layout.x1, row.from);
  const front = lerp(left, lerp(layout.x0, layout.x1, row.to), row.paint);
  if (x < left || x > front) return null;
  const brush = clamp01((front - x) / 8);
  const shimmer = 0.9 + 0.1 * Math.sin(scene.time * 1.7 + x * 0.05 + y * 0.31);
  const cover = 0.84 * (0.35 + 0.65 * brush) * shimmer * row.alpha;
  return { cover, hue: row.critical ? 'racing' : 'glacial' };
}

/** `value` moved to the nearest multiple of `step`. */
function snapped(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/**
 * The faint grid: a line at each period close and the base line under the bars. The lines sit on
 * every fourth column and on an even row, where the 8 x 8 Bayer pattern lights a faint line
 * evenly; elsewhere a column or a row can miss every threshold and the line vanishes.
 */
function gridCover(layout: Layout, x: number, y: number): number {
  const base = snapped(layout.y1, 2);
  if (y < layout.y0 || y > base + 0.5) return 0;
  if (Math.abs(y - base) < 0.5) return 0.24;
  const period = Math.round(((x - layout.x0) / (layout.x1 - layout.x0)) * PERIODS);
  if (period < 0 || period > PERIODS) return 0;
  const column = snapped(lerp(layout.x0, layout.x1, period / PERIODS), 4);
  return Math.abs(x - column) < 0.5 ? 0.16 : 0;
}

/** Where the pointer pulls the grain from: farther out, so the grain gathers towards it. */
function pulled(scene: Scene, x: number, y: number): [number, number, number] {
  const { pull } = scene;
  if (pull.strength <= 0.001) return [x, y, 0];
  const [dx, dy] = [x - pull.x, y - pull.y];
  const near = Math.exp(-(dx * dx + dy * dy) / (2 * 120 * 120));
  const k = pull.strength * 0.45 * near;
  const dust = pull.strength * 0.2 * Math.exp(-(dx * dx + dy * dy) / (2 * 36 * 36));
  return [x + dx * k, y + dy * k, dust];
}

/** The grain at CSS pixel (x, y), and its colour; the reading band lights what it crosses. */
function cellOf(
  scene: Scene,
  layout: Layout,
  ink: Float32Array,
  at: { x: number; y: number; columns: number },
): { cover: number; hue: Hue } {
  const [sx, sy, dust] = pulled(scene, at.x, at.y);
  const curve = ink[Math.round(sy) * at.columns + Math.round(sx)] ?? 0;
  if (curve > 0) return { cover: curve, hue: 'polar' };
  const bar = barCover(scene, layout, sx, sy);
  const band =
    scene.scan === null
      ? 0
      : Math.exp(-(((sx - lerp(layout.x0, layout.x1, scene.scan)) / 22) ** 2));
  if (bar) return band > 0.3 ? { cover: bar.cover + 0.25 * band, hue: 'polar' } : bar;
  const grid = gridCover(layout, sx, sy) * (1 + band);
  return grid > dust ? { cover: grid, hue: 'polar' } : { cover: dust, hue: 'glacial' };
}

function plot(canvas: StageCanvas, x: number, y: number, color: Rgb) {
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
  canvas.pixels.set([color[0], color[1], color[2], 255], (y * canvas.width + x) * 4);
}

/** Paints a scene into the frame, a dot per CSS pixel where its grain passes the threshold. */
export function paintStage(canvas: StageCanvas, scene: Scene, palette: GrainPalette) {
  canvas.pixels.fill(0);
  const columns = Math.round(canvas.width / canvas.ratio);
  const rows = Math.round(canvas.height / canvas.ratio);
  const layout = layoutOf(columns, rows, scene.count);
  const ink = traceCurve(scene, layout, { columns, rows });
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const cell = cellOf(scene, layout, ink, { x, y, columns });
      if (cell.cover * scene.fade <= orderedThreshold(x, y)) continue;
      plot(canvas, Math.round(x * canvas.ratio), Math.round(y * canvas.ratio), palette[cell.hue]);
    }
  }
}

/** What the upload tells the stage. */
export type StageHandle = {
  /** A file is dragged over the stage at (x, y), CSS pixels from its corner. */
  gather: (x: number, y: number) => void;
  /** The file left, or was dropped. */
  release: () => void;
  /** A file is being read. */
  read: () => void;
  /** Back to waiting for a file. */
  rest: () => void;
  /** Moves the bars to `rows` and calls `done` once they are there. */
  settle: (rows: StageRow[], done: () => void) => void;
  /** Whether the stage moves: not under reduced motion, nor off screen. */
  animated: () => boolean;
};

export type StageMode =
  | { kind: 'idle' }
  | { kind: 'reading'; since: number }
  | { kind: 'settling'; since: number; from: StageRow[]; to: StageRow[]; done: () => void };

/** The scene for the stage's mode at `time`, without the pull. */
export function sceneOf(mode: StageMode, time: number): Omit<Scene, 'pull' | 'time'> {
  if (mode.kind === 'idle') return { ...idleScene(time), scan: null };
  if (mode.kind === 'reading') {
    const rows = paintedRows(SKETCH);
    const scan = ((time - mode.since) % SCAN_SECONDS) / SCAN_SECONDS;
    return { rows, count: rows.length, curve: 1, fade: 1, scan };
  }
  const settled = settleRows(mode.from, mode.to, (time - mode.since) / SETTLE_SECONDS);
  return { ...settled, curve: 1, fade: 1, scan: null };
}

/** The stage at rest under reduced motion: the sketch painted, its curve traced. */
const STILL: Omit<Scene, 'pull' | 'time'> = {
  rows: paintedRows(SKETCH),
  count: SKETCH.length,
  curve: 1,
  fade: 1,
  scan: null,
};

/** The stage moves slowly, so 30 frames a second are plenty. */
const FRAME_MS = 1000 / 30;

/** Draws one stage and keeps it moving while it may move and is on screen. */
class Stage implements StageHandle {
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly scheme = window.matchMedia('(prefers-color-scheme: dark)');
  private readonly resize?: ResizeObserver;
  private readonly visible?: IntersectionObserver;
  private readonly start = performance.now();
  private palette: GrainPalette;
  private image: ImageData | null = null;
  private ratio = 1;
  private onScreen = true;
  private mode: StageMode = { kind: 'idle' };
  private pull = { x: 0, y: 0, strength: 0, target: 0 };
  private frame = 0;
  private painted = 0;
  private last = 0;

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

  gather(x: number, y: number): void {
    Object.assign(this.pull, { x, y, target: 1 });
    this.wake();
  }

  release(): void {
    this.pull.target = 0;
  }

  read(): void {
    this.mode = { kind: 'reading', since: this.seconds() };
    this.wake();
  }

  rest(): void {
    this.mode = { kind: 'idle' };
    this.wake();
  }

  settle(rows: StageRow[], done: () => void): void {
    if (!this.animated()) {
      done();
      return;
    }
    const time = this.seconds();
    const from = this.mode.kind === 'idle' ? idleScene(time).rows : SKETCH.slice();
    this.mode = { kind: 'settling', since: time, from, to: rows, done };
    this.wake();
  }

  animated(): boolean {
    return !this.motion.matches && this.onScreen;
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.motion.removeEventListener('change', this.wake);
    this.scheme.removeEventListener('change', this.onScheme);
    this.resize?.disconnect();
    this.visible?.disconnect();
  }

  private seconds(now = performance.now()): number {
    return (now - this.start) / 1000;
  }

  /** Matches the canvas to its box, one pixel per device pixel, and paints it at once. */
  private fit = (): void => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const box = this.canvas.getBoundingClientRect();
    const width = Math.round(box.width * ratio);
    const height = Math.round(box.height * ratio);
    if (width < 2 || height < 2) return;
    Object.assign(this.canvas, { width, height });
    this.ratio = ratio;
    this.image = this.context.createImageData(width, height);
    this.paint(performance.now());
    this.wake();
  };

  /** Starts the loop, or holds the still frame while it may not move. */
  private wake = (): void => {
    if (this.frame) return;
    if (!this.animated()) {
      this.paint(performance.now());
      return;
    }
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  };

  private tick = (now: number): void => {
    this.frame = 0;
    const seconds = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    // The pull eases in as a file comes over, and lets go when it leaves.
    this.pull.strength += (this.pull.target - this.pull.strength) * Math.min(1, seconds * 6);
    if (now - this.painted >= FRAME_MS - 1) {
      this.painted = now;
      this.paint(now);
      this.finishSettling(now);
    }
    if (this.animated()) this.frame = requestAnimationFrame(this.tick);
  };

  /** Once the bars have settled and paused, the stage holds them and says it is done. */
  private finishSettling(now: number): void {
    const { mode } = this;
    if (mode.kind !== 'settling') return;
    if (this.seconds(now) - mode.since < SETTLE_SECONDS + SETTLED_PAUSE) return;
    this.mode = { kind: 'reading', since: this.seconds(now) };
    mode.done();
  }

  private onScheme = (): void => {
    this.palette = readPalette(this.canvas, this.context);
    if (!this.frame) this.paint(performance.now());
  };

  private paint(now: number): void {
    const image = this.image;
    if (!image) return;
    const time = this.seconds(now);
    const shown = this.motion.matches ? STILL : sceneOf(this.mode, time);
    const { x, y, strength } = this.pull;
    const scene: Scene = { ...shown, pull: { x, y, strength }, time };
    paintStage(
      { pixels: image.data, width: image.width, height: image.height, ratio: this.ratio },
      scene,
      this.palette,
    );
    this.context.putImageData(image, 0, 0);
    // The first frame painted fades the stage in (globals.css).
    if (this.canvas.dataset.render === undefined) this.canvas.dataset.render = '';
  }
}

/** Starts a stage on the canvas; null where it cannot draw, such as without a 2D context. */
export function mountGrainGantt(
  canvas: HTMLCanvasElement,
): (StageHandle & { dispose(): void }) | null {
  // jsdom has no 2D canvas at all.
  if (typeof CanvasRenderingContext2D === 'undefined') return null;
  const context = canvas.getContext('2d');
  if (!context) return null;
  return new Stage(canvas, context);
}
