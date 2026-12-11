import { orderedThreshold } from '@/shared/lib/dither';
import { clamp, hash, hueAt, inkOf, lerp, type Hue, type Ink } from '@/shared/lib/grain-ink';
import { readPalette, type GrainPalette } from '@/shared/lib/grain-palette';
import {
  drawCheck,
  drawCorners,
  drawCrack,
  drawCross,
  drawPrint,
  drawSparks,
  drawStamp,
  finderBox,
  stampWidth,
  type Shot,
} from './grain-finder';
import { drawCraneLife, drawObra, obraLayout, type Box, type ObraLayout } from './grain-obra';
import {
  BEATS,
  captureFrame,
  shotsAt,
  stillStory,
  storyFrame,
  type Frame,
  type PrintView,
  type SceneMode,
  type ShotRecord,
} from './grain-story';

/**
 * Evidencia's scene (components/evidence-scene.tsx): the half-built obra (grain-obra.ts) with the
 * viewfinder at work over it (grain-story.ts), in the orb's grain, 8 x 8 Bayer and a dot per CSS
 * pixel. Inside the viewfinder the obra is out of focus while it searches and sharpens once it
 * holds; a shot whitens it. The scene follows a pointer bringing photos (`aim`), shoots when they
 * are dropped (`shoot`) and passes from the empty page's story to the report's capture (`setMode`),
 * the roll's prints fading out. It paints at 30 frames a second, pauses off screen and holds a
 * still frame under reduced motion.
 */

export type SceneHandle = {
  setMode: (mode: SceneMode) => void;
  /** Photos are dragged over the scene at (x, y), CSS pixels from its corner. */
  aim: (x: number, y: number) => void;
  release: () => void;
  /** `count` photos were added: the viewfinder shoots, its prints flying down to the report. */
  shoot: (count: number) => void;
  dispose: () => void;
};

/** The look inside the viewfinder: where it is, how blurred, how white from a shot. */
type Lens = { box: Box; blur: number; flash: number; seed: number };

type Target = { pixels: Uint8ClampedArray; width: number; height: number; ratio: number };

const FRAME_MS = 1000 / 30;
const HALO = 8;
const hour = new Intl.DateTimeFormat('es-MX', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Mexico_City',
});

/** The hour a print was taken, `09:41`, as its stamp prints it. */
export function stampText(time: number): string {
  return hour.format(time).replace(/[^\d:]/g, '');
}

/** The obra's grain under the lens: displaced while it blurs, whitened by a shot and round it. */
function lensAt(lens: Lens, x: number, y: number): { dx: number; dy: number; glow: number } | null {
  const { box } = lens;
  const outside = Math.max(box.x - x, x - box.x - box.w, box.y - y, y - box.y - box.h, 0);
  if (outside > 0) {
    if (lens.flash <= 0 || outside > HALO) return null;
    return { dx: 0, dy: 0, glow: lens.flash * 0.4 * (1 - outside / HALO) };
  }
  const spread = lens.blur * 2;
  return {
    dx: Math.round((hash(x + lens.seed, y) - 0.5) * spread),
    dy: Math.round((hash(y + lens.seed, x + 5) - 0.5) * spread),
    glow: lens.flash * 0.92,
  };
}

type Layers = { obra: Ink; over: Ink };

const BARE = { dx: 0, dy: 0, glow: 0 };

/** The pixel of the obra seen at (x, y) through the lens, and how much a shot lights it. */
function sampleAt(obra: Ink, lens: Lens, x: number, y: number): { source: number; glow: number } {
  const look = lensAt(lens, x, y) ?? BARE;
  const sx = clamp(x + look.dx, 0, obra.columns - 1);
  const sy = clamp(y + look.dy, 0, obra.rows - 1);
  return { source: sy * obra.columns + sx, glow: look.glow };
}

/** The anchor lit at (x, y), if any: what moves over the obra first, then the obra itself. */
function grainAt({ obra, over }: Layers, lens: Lens, x: number, y: number): Hue | null {
  const at = y * obra.columns + x;
  const threshold = orderedThreshold(x, y);
  if ((over.cover[at] ?? 0) > threshold) return hueAt(over, at);
  if (over.solid[at]) return null;
  const { source, glow } = sampleAt(obra, lens, x, y);
  const cover = obra.cover[source] ?? 0;
  if (glow > Math.max(cover, threshold)) return 'polar';
  return cover > threshold ? hueAt(obra, source) : null;
}

function paintScene(target: Target, layers: Layers, lens: Lens, palette: GrainPalette) {
  target.pixels.fill(0);
  const { obra } = layers;
  for (let y = 0; y < obra.rows; y += 1) {
    for (let x = 0; x < obra.columns; x += 1) {
      const hue = grainAt(layers, lens, x, y);
      if (!hue) continue;
      const [r, g, b] = palette[hue];
      const px = Math.round(x * target.ratio);
      const py = Math.round(y * target.ratio);
      if (px < target.width && py < target.height) {
        target.pixels.set([r, g, b, 255], (py * target.width + px) * 4);
      }
    }
  }
}

function drawPrints(over: Ink, obra: Ink, prints: readonly PrintView[]): void {
  for (const print of prints) {
    drawPrint(over, obra, print);
    drawCheck(over, print.outer, print.check * print.alpha);
    if (!print.stamp || print.alpha < 0.5) continue;
    const { outer } = print;
    const x = outer.x + Math.round((outer.w - stampWidth(print.stamp.text)) / 2);
    drawStamp(over, print.stamp.text, { x, y: outer.y + outer.h + 3 }, print.stamp.shown);
  }
}

/** Where the pointer bringing photos is, eased, and how much the viewfinder follows it (0 to 1). */
type Aim = { x: number; y: number; to: { x: number; y: number }; pull: number; want: number };

class EvidenceStage implements SceneHandle {
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly dark = window.matchMedia('(prefers-color-scheme: dark)');
  private readonly sizeWatch?: ResizeObserver;
  private readonly screenWatch?: IntersectionObserver;
  private readonly seed = Math.floor(Math.random() * 997);
  private palette: GrainPalette;
  private layout: ObraLayout | null = null;
  private obra: Ink | null = null;
  private over: Ink | null = null;
  private image: ImageData | null = null;
  private ratio = 1;
  private shown = true;
  private request = 0;
  private lastPaint = 0;
  private lastTick = 0;
  private origin = performance.now();
  private epoch = Date.now();
  private from = { x: 0, y: 0 };
  private leaving: { prints: PrintView[]; since: number } | null = null;
  private shots: ShotRecord[] = [];
  private aimAt: Aim = { x: 0, y: 0, to: { x: 0, y: 0 }, pull: 0, want: 0 };
  private current: Frame | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly context: CanvasRenderingContext2D,
    private mode: SceneMode,
  ) {
    this.palette = readPalette(canvas, context);
    this.reduced.addEventListener('change', this.resume);
    this.dark.addEventListener('change', this.recolour);
    if (typeof ResizeObserver !== 'undefined') {
      this.sizeWatch = new ResizeObserver(() => this.measure());
      this.sizeWatch.observe(canvas);
    }
    if (typeof IntersectionObserver !== 'undefined') {
      this.screenWatch = new IntersectionObserver((seen) => {
        this.shown = seen[0]?.isIntersecting ?? true;
        this.resume();
      });
      this.screenWatch.observe(canvas);
    }
    this.measure();
  }

  setMode(mode: SceneMode): void {
    if (mode === this.mode) return;
    const now = performance.now();
    if (this.mode === 'story' && this.current) {
      this.leaving = { prints: this.current.prints, since: now };
    }
    this.from = this.current?.finder.center ?? this.from;
    this.mode = mode;
    this.origin = now;
    this.epoch = Date.now();
    this.resume();
  }

  aim(x: number, y: number): void {
    const { aimAt, layout } = this;
    if (!layout) return;
    // A pointer off the scene still draws the viewfinder to the nearest edge, towards it.
    const to = {
      x: Math.min(layout.columns - 8, Math.max(8, x)),
      y: Math.min(layout.ground - 8, Math.max(8, y)),
    };
    if (aimAt.want === 0 && aimAt.pull < 0.05) Object.assign(aimAt, to);
    Object.assign(aimAt, { to, want: 1 });
    this.resume();
  }

  release(): void {
    this.aimAt.want = 0;
  }

  shoot(count: number): void {
    if (!this.layout || count <= 0) return;
    const center = this.current?.finder.center ?? { x: this.aimAt.x, y: this.aimAt.y };
    const framed = finderBox(center, this.layout.finder);
    const crack = this.current?.crack;
    const inside =
      crack &&
      Math.abs(crack.at.x - center.x) < framed.w / 2 &&
      Math.abs(crack.at.y - center.y) < framed.h / 2;
    const shot: Shot = { framed, crack: inside ? crack.points : null };
    this.shots = [...this.shots, { since: this.seconds(), shot, count }];
    this.resume();
  }

  dispose(): void {
    cancelAnimationFrame(this.request);
    this.request = 0;
    this.reduced.removeEventListener('change', this.resume);
    this.dark.removeEventListener('change', this.recolour);
    this.sizeWatch?.disconnect();
    this.screenWatch?.disconnect();
  }

  private moving(): boolean {
    return this.shown && !this.reduced.matches;
  }

  private seconds(now = performance.now()): number {
    return (now - this.origin) / 1000;
  }

  /** The roll's width for a scene this wide: a print on a phone, up to three on a desk. */
  private rollFor(columns: number): number {
    return Math.round(Math.min(172, Math.max(84, columns * 0.15)));
  }

  private measure(): void {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = this.canvas.getBoundingClientRect();
    const columns = Math.round(width);
    const rows = Math.round(height);
    if (columns < 40 || rows < 40) return;
    this.canvas.width = Math.round(columns * ratio);
    this.canvas.height = Math.round(rows * ratio);
    this.ratio = ratio;
    this.layout = obraLayout(columns, rows, this.rollFor(columns));
    this.obra = drawObra(this.layout);
    this.over = inkOf(columns, rows);
    this.image = this.context.createImageData(this.canvas.width, this.canvas.height);
    this.draw(performance.now());
    this.resume();
  }

  private readonly resume = (): void => {
    if (this.request) return;
    if (!this.moving()) {
      this.draw(performance.now());
      return;
    }
    this.lastTick = performance.now();
    this.request = requestAnimationFrame(this.step);
  };

  private readonly recolour = (): void => {
    this.palette = readPalette(this.canvas, this.context);
    if (!this.request) this.draw(performance.now());
  };

  private readonly step = (now: number): void => {
    this.request = 0;
    const elapsed = Math.min(0.1, (now - this.lastTick) / 1000);
    this.lastTick = now;
    this.follow(elapsed);
    if (now - this.lastPaint >= FRAME_MS - 1) {
      this.lastPaint = now;
      this.draw(now);
    }
    if (this.moving()) this.request = requestAnimationFrame(this.step);
  };

  /** Eases the viewfinder's hold on the pointer in and out, and its place towards the pointer. */
  private follow(elapsed: number): void {
    const { aimAt } = this;
    aimAt.pull += (aimAt.want - aimAt.pull) * Math.min(1, elapsed * 7);
    aimAt.x += (aimAt.to.x - aimAt.x) * Math.min(1, elapsed * 10);
    aimAt.y += (aimAt.to.y - aimAt.y) * Math.min(1, elapsed * 10);
  }

  private frameAt(time: number): Frame {
    const layout = this.layout as ObraLayout;
    const stampOf = (round: number) =>
      stampText(this.epoch + (round * BEATS.round + BEATS.flash) * 1000);
    if (!this.moving()) {
      return this.mode === 'story'
        ? stillStory(layout, this.seed, stampOf)
        : captureFrame(layout, BEATS.focus + 0.01, this.seed, this.from);
    }
    return this.mode === 'story'
      ? storyFrame(layout, time, this.seed, stampOf)
      : captureFrame(layout, time, this.seed, this.from);
  }

  /** The prints of the story's roll fading out once the page passes to the report. */
  private leavingPrints(now: number): PrintView[] {
    if (!this.leaving) return [];
    const fade = 1 - (now - this.leaving.since) / 450;
    if (fade <= 0) {
      this.leaving = null;
      return [];
    }
    return this.leaving.prints.map((print) => ({ ...print, alpha: print.alpha * fade }));
  }

  private draw(now: number): void {
    const { layout, obra, over, image } = this;
    if (!layout || !obra || !over || !image) return;
    const time = this.seconds(now);
    const frame = this.frameAt(time);
    const pull = this.moving() ? this.aimAt.pull : 0;
    const center = {
      x: lerp(frame.finder.center.x, this.aimAt.x, pull),
      y: lerp(frame.finder.center.y, this.aimAt.y, pull),
    };
    this.current = { ...frame, finder: { ...frame.finder, center } };
    this.shots = this.shots.filter((record) => time - record.since < 2);
    const fired = shotsAt(layout, this.shots, time);
    over.cover.fill(0);
    over.solid.fill(0);
    drawCraneLife(over, layout, time, !this.moving());
    if (frame.crack) {
      drawCrack(over, frame.crack.points, frame.crack.cover, frame.crack.mend);
      if (frame.crack.sparks !== null) drawSparks(over, frame.crack.at, frame.crack.sparks);
    }
    drawPrints(over, obra, [...this.leavingPrints(now), ...frame.prints, ...fired.prints]);
    const box = finderBox(center, layout.finder);
    drawCorners(over, box, lerp(frame.finder.open, 3, pull));
    drawCross(over, center, Math.max(frame.finder.cross, pull));
    const lens: Lens = {
      box,
      blur: lerp(frame.finder.blur, 0.5, pull),
      flash: Math.max(frame.flash, fired.flash),
      seed: Math.floor(time * 12),
    };
    const target = {
      pixels: image.data,
      width: image.width,
      height: image.height,
      ratio: this.ratio,
    };
    paintScene(target, { obra, over }, lens, this.palette);
    this.context.putImageData(image, 0, 0);
    // The first frame painted fades the scene in (globals.css).
    if (this.canvas.dataset.render === undefined) this.canvas.dataset.render = '';
  }
}

/** Starts the scene on the canvas; `null` where it cannot draw, such as without a 2D context. */
export function mountEvidenceScene(canvas: HTMLCanvasElement, mode: SceneMode): SceneHandle | null {
  // jsdom has no 2D canvas.
  if (typeof CanvasRenderingContext2D === 'undefined') return null;
  const context = canvas.getContext('2d');
  return context ? new EvidenceStage(canvas, context, mode) : null;
}
