import { orderedThreshold } from '@/shared/lib/dither';
import { hueAt, inkCopy, inkOf, type Hue, type Ink } from '@/shared/lib/grain-ink';
import { readPalette, type GrainPalette, type Rgb } from '@/shared/lib/grain-palette';
import {
  buildingLayout,
  drawBuilding,
  drawBuildingLife,
  type Box,
  type BuildingLayout,
} from './grain-building';
import { wholeView, type Camera } from './grain-camera';
import { drawMarks, type MarkView } from './grain-mark';
import {
  BLANK_DRAFT,
  ReportMarks,
  STORY_SEALED,
  StoryDirector,
  type ReportDraft,
  type SceneMode,
  type ScenePhase,
} from './grain-report';
import { drawYard, drawYardLife, yardOf, type ObraYard } from './grain-yard';

/**
 * Evidencia's scene (components/evidence-scene.tsx): the finished obra (grain-building.ts) with its
 * yard (grain-yard.ts) and the marks of a report over it (grain-report.ts, grain-mark.ts), in the
 * orb's grain, 8 x 8 Bayer and a dot per CSS pixel. While the report points at a part of the obra,
 * the rest steps back and that part comes forward, faintly filled; a photo whitens it. In the
 * report the camera goes near for each photo and while it is sent (grain-camera.ts): each dot of
 * the view reads the scene where it falls, between its pixels, so the lines thicken while the grain
 * stays as fine; the empty page's story keeps to the whole scene. The scene follows the report
 * being written (`setDraft`, `setPhase`, `shoot`) and plays the story on the empty page (`setMode`).
 * It paints at 30 frames a second, pauses off screen and holds a still frame under reduced motion.
 */

export type SceneHandle = {
  setMode: (mode: SceneMode) => void;
  setDraft: (draft: ReportDraft) => void;
  setPhase: (phase: ScenePhase) => void;
  /** `count` photos were added: a flash over what is reported, and their prints fly down. */
  shoot: (count: number) => void;
  dispose: () => void;
};

type Target = { pixels: Uint8ClampedArray; width: number; height: number; ratio: number };
/** What the paint needs of the marks: what is pointed at, how much, the flash, the hue. */
type Look = { zone: Box | null; focus: number; flash: number; hue: Hue };
/** The obra and its yard as they stand this frame, and the marks over them. */
type Layers = { stage: Ink; over: Ink; look: Look };
/** A layer read where a dot falls: its cover there, and its pixel there with the most of it. */
type Read = { cover: number; at: number };
/** Where a dot of the view falls on the scene, its own threshold, and the layers read there. */
type Sample = { u: number; v: number; threshold: number; marks: Read; stage: Read };

const FRAME_MS = 1000 / 30;

function inside(zone: Box | null, x: number, y: number): boolean {
  if (!zone) return false;
  return x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h;
}

/** The stage's grain inside what is pointed at: lit by a flash, tinted, brought forward. */
function zoneGrain(
  stage: Ink,
  look: Look,
  { stage: { cover, at }, threshold }: Sample,
): Hue | null {
  if (look.flash * 0.9 > Math.max(cover, threshold)) return 'polar';
  if (cover === 0) return 0.1 * look.focus > threshold ? look.hue : null;
  return Math.min(1, cover * (1 + 0.8 * look.focus)) > threshold ? hueAt(stage, at) : null;
}

/** The anchor lit where `sample` falls, if any: the marks, then the stage, which steps back. */
function grainOf({ stage, over, look }: Layers, sample: Sample): Hue | null {
  const { marks, threshold } = sample;
  if (marks.cover > threshold) return hueAt(over, marks.at);
  if (over.solid[marks.at]) return null;
  if (inside(look.zone, sample.u, sample.v)) return zoneGrain(stage, look, sample);
  return sample.stage.cover * (1 - 0.5 * look.focus) > threshold
    ? hueAt(stage, sample.stage.at)
    : null;
}

/** Lights the view's dot at (x, y), one of the device's pixels per CSS pixel. */
function light(target: Target, [r, g, b]: Rgb, x: number, y: number): void {
  const px = Math.round(x * target.ratio);
  const py = Math.round(y * target.ratio);
  if (px < target.width && py < target.height) {
    target.pixels.set([r, g, b, 255], (py * target.width + px) * 4);
  }
}

/** The index of the pixel (x, y) of `ink`, or -1 off it. */
function indexOf(ink: Ink, x: number, y: number): number {
  return x < 0 || y < 0 || x >= ink.columns || y >= ink.rows ? -1 : y * ink.columns + x;
}

/** Reads `ink` at (u, v), between the centres of its four pixels round there, into `read`. */
function readBetween(ink: Ink, u: number, v: number, read: Read): void {
  const x = Math.floor(u);
  const y = Math.floor(v);
  read.cover = 0;
  read.at = -1;
  let most = -1;
  for (let corner = 0; corner < 4; corner += 1) {
    const dx = corner % 2;
    const dy = (corner - dx) / 2;
    const at = indexOf(ink, x + dx, y + dy);
    const cover = at < 0 ? 0 : (ink.cover[at] ?? 0);
    read.cover += cover * (1 - Math.abs(u - x - dx)) * (1 - Math.abs(v - y - dy));
    if (cover > most) {
      most = cover;
      read.at = at;
    }
  }
}

function blankSample(): Sample {
  return { u: 0, v: 0, threshold: 0, marks: { cover: 0, at: 0 }, stage: { cover: 0, at: 0 } };
}

/** Reads the layers on their own pixel (u, v), as the view stands on the scene's pixels. */
function readOn({ stage, over }: Layers, sample: Sample): void {
  const at = sample.v * stage.columns + sample.u;
  sample.marks.cover = over.cover[at] ?? 0;
  sample.marks.at = at;
  sample.stage.cover = stage.cover[at] ?? 0;
  sample.stage.at = at;
}

/** Paints the whole scene, a dot of the view on each of its pixels. */
function paintWhole(target: Target, layers: Layers, palette: GrainPalette): void {
  const { columns, rows } = layers.stage;
  const sample = blankSample();
  for (let y = 0; y < rows; y += 1) {
    sample.v = y;
    for (let x = 0; x < columns; x += 1) {
      sample.u = x;
      sample.threshold = orderedThreshold(x, y);
      readOn(layers, sample);
      const hue = grainOf(layers, sample);
      if (hue) light(target, palette[hue], x, y);
    }
  }
}

/** Paints the scene as `camera` sees it near: each dot reads the layers where it falls. */
function paintNear(target: Target, layers: Layers, camera: Camera, palette: GrainPalette): void {
  const { columns, rows } = layers.stage;
  const sample = blankSample();
  for (let y = 0; y < rows; y += 1) {
    sample.v = camera.y + (y + 0.5 - rows / 2) / camera.scale - 0.5;
    for (let x = 0; x < columns; x += 1) {
      sample.u = camera.x + (x + 0.5 - columns / 2) / camera.scale - 0.5;
      sample.threshold = orderedThreshold(x, y);
      readBetween(layers.over, sample.u, sample.v, sample.marks);
      readBetween(layers.stage, sample.u, sample.v, sample.stage);
      const hue = grainOf(layers, sample);
      if (hue) light(target, palette[hue], x, y);
    }
  }
}

function paintScene(target: Target, layers: Layers, camera: Camera, palette: GrainPalette): void {
  target.pixels.fill(0);
  if (camera.scale > 1.001) paintNear(target, layers, camera, palette);
  else paintWhole(target, layers, palette);
}

/** Held still, the scene looks at the whole obra, its depth whole while the report is sent. */
function stillView(view: MarkView, layout: BuildingLayout): MarkView {
  const depth = view.depth ? { build: 1, alpha: view.depth.alpha } : null;
  return { ...view, depth, camera: wholeView(layout) };
}

class EvidenceStage implements SceneHandle {
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly dark = window.matchMedia('(prefers-color-scheme: dark)');
  private readonly sizeWatch?: ResizeObserver;
  private readonly screenWatch?: IntersectionObserver;
  private readonly seed = Math.floor(Math.random() * 997);
  private palette: GrainPalette;
  private layout: BuildingLayout | null = null;
  private yard: ObraYard | null = null;
  /** The obra and what stands still of its yard, drawn once for each size. */
  private building: Ink | null = null;
  /** The obra and its yard as they stand this frame: the building, the hook and the truck. */
  private stage: Ink | null = null;
  private over: Ink | null = null;
  private image: ImageData | null = null;
  private marks: ReportMarks | null = null;
  private director = new StoryDirector(this.seed);
  private draft: ReportDraft = BLANK_DRAFT;
  private phase: ScenePhase = 'writing';
  private ratio = 1;
  private shown = true;
  private request = 0;
  private lastPaint = 0;
  private lastTick = 0;
  private origin = performance.now();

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
    this.mode = mode;
    this.origin = performance.now();
    this.restart();
    this.resume();
  }

  setDraft(draft: ReportDraft): void {
    this.draft = draft;
    if (this.mode === 'capture') this.marks?.setDraft(draft);
    this.resume();
  }

  setPhase(phase: ScenePhase): void {
    this.phase = phase;
    if (this.mode === 'capture') this.marks?.setPhase(phase, this.seconds());
    this.resume();
  }

  shoot(count: number): void {
    if (this.mode === 'capture' && count > 0) this.marks?.shoot(count, this.seconds());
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

  /** A fresh report's marks: in the report, what it says so far; on the empty page, the story. */
  private restart(): void {
    if (!this.layout) return;
    this.marks = new ReportMarks(this.layout, this.mode === 'capture');
    this.director = new StoryDirector(this.seed);
    if (this.mode !== 'capture') return;
    this.marks.setDraft(this.draft);
    this.marks.setPhase(this.phase, this.seconds());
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
    this.layout = buildingLayout(columns, rows);
    this.yard = yardOf(this.layout);
    this.building = drawBuilding(this.layout);
    drawYard(this.building, this.layout, this.yard);
    this.stage = inkOf(columns, rows);
    this.over = inkOf(columns, rows);
    this.image = this.context.createImageData(this.canvas.width, this.canvas.height);
    if (this.marks) this.marks.relayout(this.layout);
    else this.restart();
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
    if (this.marks && this.layout) {
      if (this.mode === 'story') this.director.play(this.marks, this.layout, this.seconds(now));
      this.marks.step(elapsed);
    }
    if (now - this.lastPaint >= FRAME_MS - 1) {
      this.lastPaint = now;
      this.draw(now);
    }
    if (this.moving()) this.request = requestAnimationFrame(this.step);
  };

  /** The marks at `time`; held still, the report as it stands, or the story's report saved. */
  private viewAt(time: number): MarkView | null {
    const { marks, layout } = this;
    if (!marks || !layout) return null;
    if (this.moving()) return marks.view(time);
    if (this.mode === 'capture') {
      marks.step(Infinity);
      return stillView(marks.view(time), layout);
    }
    const still = new ReportMarks(layout, false);
    new StoryDirector(this.seed).play(still, layout, STORY_SEALED);
    still.step(Infinity);
    return still.view(STORY_SEALED);
  }

  /** The obra and its yard as they stand at `time`, into the stage, and the marks over them. */
  private compose(layout: BuildingLayout, view: MarkView, time: number): Layers | null {
    const { yard, building, stage, over } = this;
    if (!yard || !building || !stage || !over) return null;
    const still = !this.moving();
    inkCopy(stage, building);
    drawYardLife(stage, layout, yard, { time, still });
    over.cover.fill(0);
    over.solid.fill(0);
    drawBuildingLife(over, layout, time, still);
    drawMarks(over, stage, { layout, view, time });
    const look: Look = { zone: view.zone, focus: view.focus, flash: view.flash, hue: view.hue };
    return { stage, over, look };
  }

  private draw(now: number): void {
    const { layout, image } = this;
    const time = this.seconds(now);
    const view = this.viewAt(time);
    const layers = layout && view ? this.compose(layout, view, time) : null;
    if (!image || !view || !layers) return;
    const target = {
      pixels: image.data,
      width: image.width,
      height: image.height,
      ratio: this.ratio,
    };
    paintScene(target, layers, view.camera, this.palette);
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
