import { orderedThreshold } from '@/shared/lib/dither';
import { readPalette, type GrainPalette, type Rgb } from '@/shared/lib/grain-palette';
import { activityEndDay, isCritical, type WorkProgram } from '../model/program';
import { hash, hueAt, lerp, type Ink } from '@/shared/lib/grain-ink';
import {
  craneCount,
  craneFor,
  drawSite,
  LANDS,
  liftSeconds,
  liftsFor,
  siteLayout,
  type BarPlace,
  type Lift,
  type SiteFrame,
  type SiteLayout,
} from './grain-site';

/**
 * The grain Gantt of the Programa's first step (DEC-028), see components/grain-stage.tsx: the
 * orb's grain (8 x 8 Bayer, a dot per CSS pixel) building a program in the making on a site.
 * Tower cranes (grain-site.ts) set its bars one by one like beams, the critical ones in Racing and
 * the rest in Glacial, over a faint grid of ten periods, while an excavator and a mixer truck work
 * the ground under them; then the S-curve traces itself in Polar over the bars, holds, and the
 * program dissolves grain by grain to be built again a little different.
 *
 * It answers the upload: a file dragged over it brings a hook down and pulls the grain towards the
 * pointer; dropped, the hook hoists the file while a band of light sweeps the bars; and once it is
 * read the bars move to where the program's own activities are as the site fades, before the
 * reading step draws the real Gantt.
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

/** A bar as drawn in a frame, and how present it is (0 to 1). */
type SceneRow = StageRow & { alpha: number };

/** A point on the stage in CSS pixels from its top left. */
type Point = { x: number; y: number };

/** The site at a moment, whatever the stage's size. */
export type SiteScene = {
  /** Per crane, the bar it is lifting and how far through the lift it is (0 to 1). */
  lifts: ({ row: number; t: number } | null)[];
  /** The file being read, slung from a hook `t` seconds ago from where it was dropped. */
  sheet: { t: number; from: Point | null } | null;
  /** 1, down to 0 as the bars settle into the program read. */
  presence: number;
  /** The machines stand still, as everything does under reduced motion. */
  parked?: boolean;
};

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
  site: SiteScene;
};

/* Seconds of a round of the idle stage after the last beam lands: a pause, the curve tracing
 * itself, the program held, its dissolving and the rest before the next round. */
const CURVE_GAP = 0.3;
const CURVE_LENGTH = 1.8;
const HOLD = 2.4;
const FADE_LENGTH = 1;
const REST = 0.4;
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

/** The sketch as round `round` draws it: each bar nudged a little, so no two rounds match. */
function sketchRound(round: number): StageRow[] {
  return SKETCH.map((row, index) => {
    const from = clamp01(row.from + (hash(index, round) - 0.5) * 0.04);
    const to = clamp01(Math.max(from + 0.03, row.to + (hash(index + 31, round) - 0.5) * 0.04));
    return { ...row, from, to };
  });
}

/** A round of the idle stage: who lifts each bar and when, and when the round moves on. */
export type IdlePlan = {
  lifts: Lift[];
  /** Seconds a lift takes. */
  seconds: number;
  curveStart: number;
  holdEnd: number;
  cycle: number;
};

const plans = new Map<1 | 2, IdlePlan>();

/**
 * The idle round for `cranes` cranes. Each round nudges the sketch by at most 0.02, which never
 * moves a bar's middle across the stage's: every round keeps the same lifts.
 */
export function idlePlan(cranes: 1 | 2): IdlePlan {
  const known = plans.get(cranes);
  if (known) return known;
  const lifts = liftsFor(
    SKETCH.map((row) => (row.from + row.to) / 2),
    cranes,
  );
  const seconds = liftSeconds(cranes);
  const landed = Math.max(...lifts.map((lift) => lift.start + LANDS * seconds));
  const curveStart = landed + CURVE_GAP;
  const holdEnd = curveStart + CURVE_LENGTH + HOLD;
  const plan = { lifts, seconds, curveStart, holdEnd, cycle: holdEnd + FADE_LENGTH + REST };
  plans.set(cranes, plan);
  return plan;
}

/** What each crane is lifting `t` seconds into the round. */
function liftsAt(plan: IdlePlan, t: number, cranes: 1 | 2): SiteScene['lifts'] {
  return Array.from({ length: cranes }, (_, crane) => {
    const row = plan.lifts.findIndex(
      (lift) => lift.crane === crane && t >= lift.start && t < lift.start + plan.seconds,
    );
    const lift = plan.lifts[row];
    return lift ? { row, t: (t - lift.start) / plan.seconds } : null;
  });
}

/**
 * The idle stage `time` seconds after it started: the cranes set the bars one by one, the curve
 * traces itself, the program holds, dissolves and is built again.
 */
export function idleScene(
  time: number,
  cranes: 1 | 2 = 2,
): Pick<Scene, 'rows' | 'count' | 'curve' | 'fade' | 'site'> {
  const plan = idlePlan(cranes);
  const round = Math.floor(time / plan.cycle);
  const t = time - round * plan.cycle;
  const rows = sketchRound(round).map((row, index) => {
    const lift = plan.lifts[index];
    return { ...row, alpha: !lift || t >= lift.start + LANDS * plan.seconds ? 1 : 0 };
  });
  return {
    rows,
    count: rows.length,
    curve: ease((t - plan.curveStart) / CURVE_LENGTH),
    fade: 1 - clamp01((t - plan.holdEnd) / FADE_LENGTH),
    site: { lifts: liftsAt(plan, t, cranes), sheet: null, presence: 1 },
  };
}

/** Every bar in place: the sketch as the stage holds it still or reads over it. */
export function paintedRows(rows: readonly StageRow[]): SceneRow[] {
  return rows.map((row) => ({ ...row, alpha: 1 }));
}

/** A bar that only one side has: one that grows from its start, or that shrinks into its end. */
function collapsed(row: StageRow, at: 'from' | 'to'): StageRow {
  return { from: row[at], to: row[at], critical: row.critical };
}

/** One bar `s` (0 to 1, eased) of the way from `a` to `b`, either of which may be missing. */
function between(a: StageRow | undefined, b: StageRow | undefined, s: number): SceneRow {
  const start = a ?? (b && collapsed(b, 'from'));
  const end = b ?? (a && collapsed(a, 'to'));
  if (!start || !end) return { from: 0, to: 0, critical: false, alpha: 0 };
  return {
    from: lerp(start.from, end.from, s),
    to: lerp(start.to, end.to, s),
    critical: s < 0.5 ? start.critical : end.critical,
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

/** The site's layout and the bars' rows: how far apart, and half a bar's height. */
type Layout = SiteLayout & { pitch: number; half: number };

function layoutOf(columns: number, rows: number, count: number): Layout {
  const site = siteLayout(columns, rows);
  const pitch = (site.y1 - site.y0) / Math.max(1, count);
  return { ...site, pitch, half: Math.max(1.5, Math.min(5, pitch * 0.22)) };
}

/** Where row `index` of the scene sits on the stage. */
function placeOf(layout: Layout, row: StageRow, index: number): BarPlace {
  return {
    left: lerp(layout.x0, layout.x1, row.from),
    right: lerp(layout.x0, layout.x1, row.to),
    middle: layout.y0 + layout.pitch * (index + 0.5),
    half: layout.half,
    critical: row.critical,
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

/** The grain a bar puts at (x, y), shimmering a little. */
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
  if (x < lerp(layout.x0, layout.x1, row.from) || x > lerp(layout.x0, layout.x1, row.to)) {
    return null;
  }
  const shimmer = 0.9 + 0.1 * Math.sin(scene.time * 1.7 + x * 0.05 + y * 0.31);
  return { cover: 0.78 * shimmer * row.alpha, hue: row.critical ? 'racing' : 'glacial' };
}

/** `value` moved to the nearest multiple of `step`. */
function snapped(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/**
 * The faint grid: a line at each period close, and the ground the bars and the cranes stand on.
 * The lines sit on every fourth column and on an even row, where the 8 x 8 Bayer pattern lights a
 * faint line evenly; elsewhere a column or a row can miss every threshold and the line vanishes.
 */
function gridCover(layout: Layout, x: number, y: number): number {
  const base = snapped(layout.ground, 2);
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
  const k = pull.strength * 0.3 * near;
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

/** The site's frame for a scene on a stage of this layout. */
function siteFrameOf(scene: Scene, layout: Layout): SiteFrame {
  const lifts = scene.site.lifts.map((lift) => {
    const row = lift ? scene.rows[lift.row] : undefined;
    return lift && row ? { bar: placeOf(layout, row, lift.row), t: lift.t } : null;
  });
  const { sheet } = scene.site;
  return {
    layout,
    lifts,
    sheet: sheet && {
      ...sheet,
      crane: sheet.from ? craneFor(layout, sheet.from.x) : layout.cranes.length - 1,
    },
    pull: scene.pull,
    half: Math.round(layout.half),
    time: scene.time,
    parked: scene.site.parked,
  };
}

/**
 * The site at (x, y): its grain's anchor where the grain passes the threshold there; `hidden` where
 * a body of it (a cab, a machine) hides what is behind; `null` where what it covers shows through.
 */
function siteHue(site: Ink, presence: number, at: { x: number; y: number; threshold: number }) {
  const index = at.y * site.columns + at.x;
  if ((site.cover[index] ?? 0) * presence > at.threshold) return hueAt(site, index);
  return site.solid[index] && presence > at.threshold ? 'hidden' : null;
}

/**
 * Paints a scene into the frame, a dot per CSS pixel where its grain passes the threshold: the
 * site over the program, its bodies hiding what is behind them; the program dissolves at the end
 * of a round while the site stays.
 */
export function paintStage(canvas: StageCanvas, scene: Scene, palette: GrainPalette) {
  canvas.pixels.fill(0);
  const columns = Math.round(canvas.width / canvas.ratio);
  const rows = Math.round(canvas.height / canvas.ratio);
  const layout = layoutOf(columns, rows, scene.count);
  const ink = traceCurve(scene, layout, { columns, rows });
  const site = drawSite(siteFrameOf(scene, layout), columns, rows);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const threshold = orderedThreshold(x, y);
      const steel = siteHue(site, scene.site.presence, { x, y, threshold });
      if (steel === 'hidden') continue;
      const cell = steel ? null : cellOf(scene, layout, ink, { x, y, columns });
      if (cell && cell.cover * scene.fade <= threshold) continue;
      const hue = steel ?? cell?.hue ?? 'polar';
      plot(canvas, Math.round(x * canvas.ratio), Math.round(y * canvas.ratio), palette[hue]);
    }
  }
}

/** What the upload tells the stage. */
export type StageHandle = {
  /** A file is dragged over the stage at (x, y), CSS pixels from its corner. */
  gather: (x: number, y: number) => void;
  /** The file left, or was dropped. */
  release: () => void;
  /** A file is being read; the hook hoists it from where it was dropped, if it was. */
  read: () => void;
  /** Back to waiting for a file. */
  rest: () => void;
  /** Moves the bars to `rows` and calls `done` once they are there. */
  settle: (rows: StageRow[], done: () => void) => void;
  /** Whether the stage moves: not under reduced motion, nor off screen. */
  animated: () => boolean;
};

/** A file being read: since when, in the stage's seconds, and where it was dropped, if it was. */
type Reading = { since: number; drop: Point | null };

export type StageMode =
  | { kind: 'idle' }
  | { kind: 'reading'; read: Reading }
  | {
      kind: 'settling';
      since: number;
      read: Reading;
      from: StageRow[];
      to: StageRow[];
      done: () => void;
    };

/** The scene for the stage's mode at `time` with `cranes` cranes, without the pull. */
export function sceneOf(
  mode: StageMode,
  time: number,
  cranes: 1 | 2 = 2,
): Omit<Scene, 'pull' | 'time'> {
  if (mode.kind === 'idle') return { ...idleScene(time, cranes), scan: null };
  const sheet = { t: time - mode.read.since, from: mode.read.drop };
  if (mode.kind === 'reading') {
    const rows = paintedRows(SKETCH);
    const scan = ((time - mode.read.since) % SCAN_SECONDS) / SCAN_SECONDS;
    const site = { lifts: [], sheet, presence: 1 };
    return { rows, count: rows.length, curve: 1, fade: 1, scan, site };
  }
  const t = (time - mode.since) / SETTLE_SECONDS;
  const site = { lifts: [], sheet, presence: 1 - clamp01(t / 0.7) };
  return { ...settleRows(mode.from, mode.to, t), curve: 1, fade: 1, scan: null, site };
}

/**
 * The stage at rest under reduced motion: the sketch built, its curve traced, the cranes still,
 * the truck parked at its stop and the excavator's arm out.
 */
const STILL: Omit<Scene, 'pull' | 'time'> = {
  rows: paintedRows(SKETCH),
  count: SKETCH.length,
  curve: 1,
  fade: 1,
  scan: null,
  site: { lifts: [], sheet: null, presence: 1, parked: true },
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
  private cranes: 1 | 2 = 2;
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
    // Read straight after a drop, the pull is still there: the hook takes the file from there.
    const { x, y, strength } = this.pull;
    const drop = strength > 0.05 ? { x, y } : null;
    this.mode = { kind: 'reading', read: { since: this.seconds(), drop } };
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
    const { mode } = this;
    const from = mode.kind === 'idle' ? idleScene(time, this.cranes).rows : SKETCH.slice();
    const read = mode.kind === 'idle' ? { since: time, drop: null } : mode.read;
    this.mode = { kind: 'settling', since: time, read, from, to: rows, done };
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
    this.cranes = craneCount(Math.round(box.width));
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
    this.mode = { kind: 'reading', read: mode.read };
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
    const shown = this.motion.matches ? STILL : sceneOf(this.mode, time, this.cranes);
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
