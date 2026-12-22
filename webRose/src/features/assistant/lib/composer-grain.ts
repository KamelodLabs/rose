import { orderedThreshold } from '@/shared/lib/dither';
import { readColor, type Rgb } from '@/shared/lib/grain-palette';
import { RAMP } from '@/shared/ui/grain-screen';
import { faceOf, paintText, textGrains, wrapLines, type TextGrain } from './text-grain';

/**
 * The composer's grain, see components/composer-grain.tsx: Dosp's grain inside the field, painted
 * on a 2D canvas laid over the box and reaching `RISE` CSS pixels above it. Three things live in it:
 *
 * - The hint. The placeholder is set in grain: the field's own letters through a Bayer screen
 *   (`HINT_SHARE`), grey, with Glacial grain mixing in towards its end like a rail label's ramp.
 *   When the field takes focus the ramp runs in from the start. The first key typed lifts the
 *   grains off the line like dust, from its start, out of the way of the words coming in; when
 *   the field empties they gather back into the letters.
 * - A question sent. Its words turn to grain where they stood, in the text colour, and the grains
 *   rise out of the box, those at the start first, swaying and drawn a little towards the middle,
 *   turning Glacial as they go and thinning out.
 * - The voice. While the user dictates, the toolbar's free middle holds a line of Glacial dots
 *   that stands up in columns as the voice is heard and flows left.
 *
 * Grains sit on whole device pixels, like the orb's, and come and go by thinning out, each at its
 * own threshold, rather than by going translucent together.
 */

/** The colours: the hint's grey, the text colour a question starts from, and Glacial. */
type ComposerPalette = { hint: Rgb; ink: Rgb; glacial: Rgb };

/** CSS pixels above the box that the canvas reaches into, for a question's grain to rise through. */
export const RISE = 112;

/** Shares of a letter's grain let through: the hint's, so it reads yet is grain, and a question's. */
export const HINT_SHARE = 0.8;
const RELEASE_SHARE = 0.9;

/** Seconds the hint takes to lift away as typing starts, and to gather back once the field empties. */
const HINT_OUT = 0.36;
const HINT_IN = 0.7;
/** How far its grains lag one another, as a share of either move: those at the start go first. */
const HINT_LAG = 0.55;
/** Seconds the first hint waits for the composer to rise in, and a hint after a question is sent. */
const HINT_OPENING = 0.45;
const HINT_AFTER_RELEASE = 0.35;

/**
 * Where the hint's Glacial ramp stands, as a shift along the hint: at 0 it is a rail label's (none
 * for the first 8%, all of it from 82%); at rest it only reaches into the end. Focus runs it in.
 */
export const RAMP_REST = 0.5;
const RAMP_SECONDS = 0.52;

/** Seconds a sent question's grains rise for, give or take a third, and the most it keeps. */
const RELEASE_LIFE = 0.9;
const RELEASE_MAX = 14000;
/** Their upward pull, in CSS pixels per second squared. */
const RELEASE_LIFT = 150;

/** The voice's line: a column every 3 CSS pixels, dots 2 apart, flowing left 40 a second. */
const WAVE = { pitch: 3, step: 2, speed: 40, rate: 30 } as const;

type Mode = 'in' | 'out';

/** A grain of the hint, with its ramp threshold, where it lifts away to and gathers from. */
export type HintGrain = TextGrain & {
  ramp: number;
  fade: number;
  away: readonly [number, number];
  from: readonly [number, number];
  lag: number;
};

type Hint = { text: string; grains: HintGrain[]; mode: Mode; start: number };

/** A grain of a sent question: where it stood on the canvas, in CSS pixels, and how it rises. */
export type Mote = {
  x: number;
  y: number;
  lag: number;
  life: number;
  /** CSS pixels a second it sets off upwards at, and how far it sways either side. */
  rise: number;
  sway: number;
  phase: number;
  /** CSS pixels it is drawn towards the middle by the end of its life. */
  pull: number;
  /** Seconds it keeps the text colour before it turns Glacial. */
  turn: number;
  fade: number;
};

/** Where a moving grain is, as an offset in CSS pixels, how much it shows and in which colour. */
export type Pose = { dx: number; dy: number; alpha: number; glacial: boolean };

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smooth(t: number): number {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
}

/** How much a grain shows at `presence` (0 to 1): it comes or goes near its own `threshold`. */
export function thinned(presence: number, threshold: number): number {
  return smooth((presence - threshold) / 0.12 + 0.5);
}

/** The hint's Glacial share at `along` (0 to 1), its ramp shifted along it by `shift`. */
export function rampAt(along: number, shift: number): number {
  return smooth((along - shift - RAMP.from) / (RAMP.to - RAMP.from));
}

/** A hint grain `progress` (0 to 1) through gathering in or lifting away, written into `pose`. */
export function hintPose(grain: HintGrain, mode: Mode, progress: number, pose: Pose): Pose {
  const local = clamp01(progress * (1 + HINT_LAG) - grain.lag);
  // Lifting away it speeds up as it goes; gathering in it slows as it settles.
  const [x, y] = mode === 'out' ? grain.away : grain.from;
  const reach = mode === 'out' ? local * local : (1 - local) ** 3;
  pose.dx = x * reach;
  pose.dy = y * reach;
  pose.alpha = thinned(mode === 'out' ? 1 - local : local, grain.fade);
  return pose;
}

/** A sent question's grain `age` seconds after it was sent, written into `pose`; null once gone. */
export function motePose(mote: Mote, age: number, pose: Pose): Pose | null {
  const t = age - mote.lag;
  if (t >= mote.life) return null;
  const rising = Math.max(0, t);
  const k = rising / mote.life;
  const sway = Math.sin(mote.phase + rising * 6) * mote.sway * rising;
  pose.dx = sway + mote.pull * smooth(k);
  pose.dy = -(mote.rise * rising + 0.5 * RELEASE_LIFT * rising * rising);
  pose.alpha = thinned(1 - smooth((k - 0.3) / 0.7), mote.fade);
  pose.glacial = rising > mote.turn;
  return pose;
}

/** How many dots a column of the voice stands above and below its line at `level`, 0 to 1. */
export function waveReach(level: number, rows: number): number {
  return Math.round(Math.sqrt(clamp01(level)) * rows);
}

/**
 * The hint's grains: each with its ramp threshold, from the Bayer screen shifted off the one that
 * cut the letters, so the colour does not follow the cut; where it lifts away to (up, drifting a
 * little right) and gathers from, in CSS pixels; and how late it moves.
 */
export function hintGrains(grains: TextGrain[]): HintGrain[] {
  return grains.map((grain) => ({
    ...grain,
    ramp: orderedThreshold(grain.x + 3, grain.y + 1),
    fade: 0.08 + 0.84 * Math.random(),
    away: [2 + 10 * Math.random(), -(6 + 14 * Math.random())],
    from: [(Math.random() - 0.5) * 28, (Math.random() - 0.5) * 14],
    lag: HINT_LAG * (0.8 * grain.along + 0.2 * Math.random()),
  }));
}

/**
 * A sent question's grains, from its text's grains laid at `origin` on the canvas, drawn towards
 * the canvas's `middle`, in CSS pixels. A long question keeps every n-th grain.
 */
export function releaseMotes(
  grains: TextGrain[],
  origin: readonly [number, number],
  middle: number,
): Mote[] {
  const every = Math.max(1, Math.ceil(grains.length / RELEASE_MAX));
  const motes: Mote[] = [];
  for (let i = 0; i < grains.length; i += every) {
    const grain = grains[i];
    if (!grain) continue;
    const x = origin[0] + grain.x;
    motes.push({
      x,
      y: origin[1] + grain.y,
      lag: 0.3 * grain.along + 0.06 * Math.random(),
      life: RELEASE_LIFE * (0.7 + 0.6 * Math.random()),
      rise: 18 + 50 * Math.random(),
      sway: 4 + 10 * Math.random(),
      phase: Math.random() * Math.PI * 2,
      pull: (middle - x) * 0.18,
      turn: 0.04 + 0.3 * Math.random(),
      fade: 0.08 + 0.84 * Math.random(),
    });
  }
  return motes;
}

/** What the composer tells its grain. */
export type ComposerGrainHandle = {
  /** Whether the field is empty: the hint gathers in, or lifts away. */
  setEmpty: (empty: boolean) => void;
  /** The placeholder the hint spells. */
  setHint: (text: string) => void;
  /** While the user dictates, how loud the voice is, 0 to 1; null otherwise. */
  setVoice: (level: (() => number) | null) => void;
  /** A question is sent: its words turn to grain and rise. Call it before the field is cleared. */
  release: () => void;
  dispose: () => void;
};

/** The field the hint and the questions are set in, and the toolbar's free middle for the voice. */
type Parts = { field: HTMLTextAreaElement; wave: HTMLElement | null };

/** A box of device pixels: left, top, right and bottom, the last two past its end. */
type Bounds = [number, number, number, number];

function union(a: Bounds | null, b: Bounds | null): Bounds | null {
  if (!a || !b) return a ?? b;
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
}

function lengthOf(mode: Mode): number {
  return mode === 'in' ? HINT_IN : HINT_OUT;
}

function readComposerPalette(
  element: HTMLElement,
  context: CanvasRenderingContext2D,
): ComposerPalette {
  return {
    hint: readColor(element, context, '--grain-hint', [196, 199, 200]),
    ink: readColor(element, context, '--grain-ink', [241, 243, 244]),
    glacial: readColor(element, context, '--grain-glacial', [156, 198, 224]),
  };
}

/**
 * The frame's pixels. Only what changed goes to the canvas: the box the last frame drew in, which
 * is cleared first, and the box this one draws in.
 */
class Painter {
  image: ImageData | null = null;
  private cleared: Bounds | null = null;
  /** The box drawn in so far this frame: left, top, right and bottom, empty while left > right. */
  private readonly drawn: Bounds = [Infinity, Infinity, -Infinity, -Infinity];

  constructor(private readonly context: CanvasRenderingContext2D) {}

  resize(width: number, height: number): void {
    this.image = this.context.createImageData(width, height);
    this.cleared = null;
    this.drawn.splice(0, 4, Infinity, Infinity, -Infinity, -Infinity);
  }

  /** Clears what the last frame drew, before this one paints. */
  begin(): void {
    const { image, drawn } = this;
    if (!image) return;
    const [x0, y0, x1, y1] = drawn;
    for (let y = y0; y < y1; y += 1) {
      image.data.fill(0, (y * image.width + x0) * 4, (y * image.width + x1) * 4);
    }
    this.cleared = x0 < x1 ? [x0, y0, x1, y1] : null;
    drawn.splice(0, 4, Infinity, Infinity, -Infinity, -Infinity);
  }

  plot(x: number, y: number, color: Rgb, alpha: number): void {
    const image = this.image;
    if (!image || x < 0 || y < 0 || x >= image.width || y >= image.height) return;
    const at = (y * image.width + x) * 4;
    image.data[at] = color[0];
    image.data[at + 1] = color[1];
    image.data[at + 2] = color[2];
    image.data[at + 3] = Math.round(alpha * 255);
    const drawn = this.drawn;
    drawn[0] = Math.min(drawn[0], x);
    drawn[1] = Math.min(drawn[1], y);
    drawn[2] = Math.max(drawn[2], x + 1);
    drawn[3] = Math.max(drawn[3], y + 1);
  }

  /** Puts the cleared box and the drawn one on the canvas. */
  end(): void {
    const drawn = this.drawn[0] < this.drawn[2] ? ([...this.drawn] as Bounds) : null;
    const region = union(this.cleared, drawn);
    if (!this.image || !region) return;
    const [x0, y0, x1, y1] = region;
    this.context.putImageData(this.image, 0, 0, x0, y0, x1 - x0, y1 - y0);
  }
}

/** Draws one composer's grain and keeps it moving while something in it moves. */
class ComposerGrain implements ComposerGrainHandle {
  private readonly motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly scheme = window.matchMedia('(prefers-color-scheme: dark)');
  private readonly resize?: ResizeObserver;
  private readonly visible?: IntersectionObserver;
  private readonly started = performance.now();
  private readonly pose: Pose = { dx: 0, dy: 0, alpha: 0, glacial: false };
  private readonly painter: Painter;
  private palette: ComposerPalette;
  private ratio = 1;
  private onScreen = true;
  private frame = 0;
  private text = '';
  private empty = true;
  private hint: Hint | null = null;
  private leaving: Hint | null = null;
  /** The key of the layout the hint was set for: the field's width, font and density. */
  private built = '';
  private ramp = { from: RAMP_REST, to: RAMP_REST, start: -Infinity };
  private motes: Mote[] = [];
  private releasedAt = -Infinity;
  private voice: (() => number) | null = null;
  private heard: number[] = [];
  private heardUntil = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly scratch: CanvasRenderingContext2D,
    context: CanvasRenderingContext2D,
    private readonly parts: Parts,
  ) {
    this.painter = new Painter(context);
    this.palette = readComposerPalette(canvas, context);
    this.motion.addEventListener('change', this.wake);
    this.scheme.addEventListener('change', this.onScheme);
    parts.field.addEventListener('focus', this.onFocus);
    parts.field.addEventListener('blur', this.onBlur);
    document.fonts?.addEventListener('loadingdone', this.onFonts);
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

  setEmpty(empty: boolean): void {
    if (empty === this.empty) return;
    this.empty = empty;
    if (this.hint) this.turn(this.hint, empty ? 'in' : 'out');
    this.wake();
  }

  setHint(text: string): void {
    if (text === this.text) return;
    const first = this.text === '';
    this.text = text;
    // While the field is empty, the old hint lifts away as the new one gathers in.
    if (this.hint && this.empty) {
      this.turn(this.hint, 'out');
      this.leaving = this.hint;
    }
    const wait = first && this.animated() ? HINT_OPENING : 0;
    this.hint = this.build(text, this.empty ? 'in' : 'out', this.now() + wait);
    this.wake();
  }

  setVoice(level: (() => number) | null): void {
    this.voice = level;
    this.heard = [];
    this.wake();
  }

  release(): void {
    const text = this.parts.field.value;
    if (!this.animated() || !text.trim()) return;
    const grains = this.grainsOf(text, RELEASE_SHARE);
    this.motes = releaseMotes(grains, this.origin(), this.canvas.width / this.ratio / 2);
    this.releasedAt = this.now();
    this.wake();
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.motion.removeEventListener('change', this.wake);
    this.scheme.removeEventListener('change', this.onScheme);
    this.parts.field.removeEventListener('focus', this.onFocus);
    this.parts.field.removeEventListener('blur', this.onBlur);
    document.fonts?.removeEventListener('loadingdone', this.onFonts);
    this.resize?.disconnect();
    this.visible?.disconnect();
    delete this.parts.field.dataset.grain;
  }

  private animated(): boolean {
    return !this.motion.matches && this.onScreen;
  }

  /** Seconds on the grain's clock. */
  private now(at = performance.now()): number {
    return (at - this.started) / 1000;
  }

  /**
   * Turns the hint to gather in or lift away, picking up where its last move left off, so a key
   * typed and deleted at once never jumps. After a question is sent it waits for the words to rise.
   */
  private turn(hint: Hint, mode: Mode): void {
    if (hint.mode === mode) return;
    const time = this.now();
    const done = clamp01((time - hint.start) / lengthOf(hint.mode));
    const wait =
      mode === 'in' && time - this.releasedAt < HINT_AFTER_RELEASE ? HINT_AFTER_RELEASE : 0;
    hint.mode = mode;
    hint.start = this.animated()
      ? time - (1 - done) * lengthOf(mode) + (done >= 1 ? wait : 0)
      : -Infinity;
  }

  /** The grains of `text` set as the field sets it, from its top left. */
  private grainsOf(text: string, share: number): TextGrain[] {
    const field = this.parts.field;
    const style = getComputedStyle(field);
    const width =
      field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    if (width <= 0) return [];
    const face = faceOf(field, this.scratch);
    const lines = wrapLines(text, width, (line) => this.scratch.measureText(line).width);
    return textGrains(paintText(this.scratch, lines, face), share);
  }

  private build(text: string, mode: Mode, start: number): Hint | null {
    if (!text) return null;
    const grains = hintGrains(this.grainsOf(text, HINT_SHARE));
    return { text, grains, mode, start: this.animated() ? start : -Infinity };
  }

  /** The field's first line's top left on the canvas, in whole CSS pixels. */
  private origin(): [number, number] {
    const field = this.parts.field;
    const box = this.canvas.getBoundingClientRect();
    const rect = field.getBoundingClientRect();
    const style = getComputedStyle(field);
    const x = rect.left - box.left + field.clientLeft + parseFloat(style.paddingLeft);
    const y = rect.top - box.top + field.clientTop + parseFloat(style.paddingTop) - field.scrollTop;
    return [Math.round(x), Math.round(y)];
  }

  /** Matches the canvas to its box, one pixel per device pixel, and sets the hint again if needed. */
  private fit = (): void => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const box = this.canvas.getBoundingClientRect();
    const [width, height] = [Math.round(box.width * ratio), Math.round(box.height * ratio)];
    if (width < 2 || height < 2) return;
    if (width !== this.canvas.width || height !== this.canvas.height || ratio !== this.ratio) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.ratio = ratio;
      this.painter.resize(width, height);
    }
    this.rebuild();
    this.wake();
  };

  /** Sets the hint again when the field's width, font or density has changed. */
  private rebuild(force = false): void {
    const field = this.parts.field;
    const key = `${field.clientWidth}|${getComputedStyle(field).font}|${this.ratio}`;
    if (key === this.built && !force) return;
    this.built = key;
    const hint = this.hint;
    if (hint) this.hint = this.build(hint.text, hint.mode, hint.start);
  }

  private onFonts = (): void => {
    this.rebuild(true);
    this.wake();
  };

  private onFocus = (): void => this.aimRamp(0);

  private onBlur = (): void => this.aimRamp(RAMP_REST);

  private aimRamp(to: number): void {
    const time = this.now();
    this.ramp = { from: this.animated() ? this.rampShift(time) : to, to, start: time };
    this.wake();
  }

  private rampShift(time: number): number {
    const { from, to, start } = this.ramp;
    const t = clamp01((time - start) / RAMP_SECONDS);
    return from + (to - from) * (1 - (1 - t) ** 3);
  }

  private onScheme = (): void => {
    const context = this.canvas.getContext('2d');
    if (context) this.palette = readComposerPalette(this.canvas, context);
    this.wake();
  };

  /** Whether anything is still moving at `time`. */
  private moving(time: number): boolean {
    const hints = [this.hint, this.leaving].some(
      (hint) => hint !== null && time < hint.start + lengthOf(hint.mode),
    );
    const ramp = time < this.ramp.start + RAMP_SECONDS;
    return hints || ramp || this.motes.length > 0 || this.voice !== null;
  }

  /** Paints a frame, and keeps painting while something moves and the grain may move. */
  private wake = (): void => {
    if (!this.frame) this.frame = requestAnimationFrame(this.tick);
  };

  private tick = (at: number): void => {
    this.frame = 0;
    const time = this.now(at);
    this.paint(time);
    if (this.leaving && time >= this.leaving.start + HINT_OUT) this.leaving = null;
    if (this.animated() && this.moving(time)) this.frame = requestAnimationFrame(this.tick);
  };

  private paint(time: number): void {
    if (!this.painter.image) return;
    this.painter.begin();
    const origin = this.origin();
    if (this.leaving) this.paintHint(this.leaving, time, origin);
    if (this.hint) this.paintHint(this.hint, time, origin);
    this.paintMotes(time);
    this.paintWave(time);
    this.painter.end();
    // Once the grain draws the hint, the field's own placeholder steps aside (globals.css).
    if (this.parts.field.dataset.grain === undefined) this.parts.field.dataset.grain = '';
  }

  private paintHint(hint: Hint, time: number, [left, top]: [number, number]): void {
    const progress = clamp01((time - hint.start) / lengthOf(hint.mode));
    if (hint.mode === 'out' && progress >= 1) return;
    const shift = this.rampShift(time);
    const { hint: grey, glacial } = this.palette;
    for (const grain of hint.grains) {
      const pose = hintPose(grain, hint.mode, progress, this.pose);
      if (pose.alpha < 0.02) continue;
      const colour = rampAt(grain.along, shift) > grain.ramp ? glacial : grey;
      this.grain(left + grain.x + pose.dx, top + grain.y + pose.dy, colour, pose.alpha);
    }
  }

  private paintMotes(time: number): void {
    if (this.motes.length === 0) return;
    const age = time - this.releasedAt;
    const { ink, glacial } = this.palette;
    let alive = 0;
    for (const mote of this.motes) {
      const pose = motePose(mote, age, this.pose);
      if (!pose) continue;
      alive += 1;
      if (pose.alpha < 0.02) continue;
      this.grain(mote.x + pose.dx, mote.y + pose.dy, pose.glacial ? glacial : ink, pose.alpha);
    }
    if (alive === 0) this.motes = [];
  }

  /** Keeps what the voice was, a sample every 1/30 s, for the line to flow left. */
  private listen(time: number, level: number): void {
    if (this.heard.length === 0) this.heardUntil = time;
    while (this.heardUntil <= time) {
      this.heard.push(level);
      this.heardUntil += 1 / WAVE.rate;
    }
    const keep = WAVE.rate * 20;
    if (this.heard.length > keep) this.heard.splice(0, this.heard.length - keep);
  }

  private heardAgo(seconds: number): number {
    return this.heard[this.heard.length - 1 - Math.round(seconds * WAVE.rate)] ?? 0;
  }

  private paintWave(time: number): void {
    const area = this.parts.wave;
    if (!this.voice || !area) return;
    this.listen(time, this.animated() ? this.voice() : 0);
    const box = this.canvas.getBoundingClientRect();
    const rect = area.getBoundingClientRect();
    // Inset from the buttons either side, so the voice never touches them.
    const [left, right] = [rect.left - box.left + 4, rect.right - box.left - 6];
    const middle = rect.top - box.top + rect.height / 2;
    const rows = Math.max(0, Math.floor((rect.height / 2 - 3) / WAVE.step));
    for (let x = right - WAVE.pitch; x >= left; x -= WAVE.pitch) {
      const reach = waveReach(this.heardAgo((right - x) / WAVE.speed), rows);
      // The line fades in from its left end, where what was heard runs out.
      const alpha = smooth((x - left) / Math.max(1, (right - left) * 0.3));
      for (let k = -reach; k <= reach; k += 1) {
        this.grain(x, middle + k * WAVE.step, this.palette.glacial, alpha);
      }
    }
  }

  /** A grain, a CSS pixel square, at (x, y) in CSS pixels on the canvas, on whole device pixels. */
  private grain(x: number, y: number, colour: Rgb, alpha: number): void {
    const size = Math.max(1, Math.round(this.ratio));
    const [left, top] = [Math.round(x * this.ratio), Math.round(y * this.ratio)];
    for (let i = 0; i < size * size; i += 1) {
      this.painter.plot(left + (i % size), top + Math.floor(i / size), colour, alpha);
    }
  }
}

/** Starts the grain on the canvas; null where it cannot draw, such as without a 2D context. */
export function mountComposerGrain(
  canvas: HTMLCanvasElement,
  parts: Parts,
): ComposerGrainHandle | null {
  // jsdom has no 2D canvas at all.
  if (typeof CanvasRenderingContext2D === 'undefined') return null;
  const context = canvas.getContext('2d');
  const scratch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!context || !scratch) return null;
  return new ComposerGrain(canvas, scratch, context, parts);
}
