import { orderedThreshold } from '@/shared/lib/dither';
import { hueAt, inkOf, type Hue, type Ink } from '@/shared/lib/grain-ink';
import { readPalette, type GrainPalette } from '@/shared/lib/grain-palette';
import {
  buildingLayout,
  drawBuilding,
  drawBuildingLife,
  type Box,
  type BuildingLayout,
} from './grain-building';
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

/**
 * Evidencia's scene (components/evidence-scene.tsx): the finished obra (grain-building.ts) and the
 * marks of a report over it (grain-report.ts, grain-mark.ts), in the orb's grain, 8 x 8 Bayer and a
 * dot per CSS pixel. While the report points at a part of the obra, the rest steps back and that
 * part comes forward, faintly filled; a photo whitens it. The scene follows the report being
 * written (`setDraft`, `setPhase`, `shoot`) and plays the story on the empty page (`setMode`). It
 * paints at 30 frames a second, pauses off screen and holds a still frame under reduced motion.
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
type Layers = { building: Ink; over: Ink; look: Look };

const FRAME_MS = 1000 / 30;

function inside(zone: Box | null, x: number, y: number): boolean {
  if (!zone) return false;
  return x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h;
}

/** The obra's grain inside what is pointed at: lit by a flash, its glass tinted, brought forward. */
function zoneGrain(building: Ink, look: Look, at: number, threshold: number): Hue | null {
  const cover = building.cover[at] ?? 0;
  if (look.flash * 0.9 > Math.max(cover, threshold)) return 'polar';
  if (cover === 0) return 0.1 * look.focus > threshold ? look.hue : null;
  return Math.min(1, cover * (1 + 0.8 * look.focus)) > threshold ? hueAt(building, at) : null;
}

/** The anchor lit at (x, y), if any: the marks first, then the obra, which the zone brings forward. */
function grainAt({ building, over, look }: Layers, x: number, y: number): Hue | null {
  const at = y * building.columns + x;
  const threshold = orderedThreshold(x, y);
  if ((over.cover[at] ?? 0) > threshold) return hueAt(over, at);
  if (over.solid[at]) return null;
  if (inside(look.zone, x, y)) return zoneGrain(building, look, at, threshold);
  const cover = building.cover[at] ?? 0;
  return cover * (1 - 0.5 * look.focus) > threshold ? hueAt(building, at) : null;
}

/** Held still, the obra's depth shows whole while the report is sent, and nothing sweeps it. */
function stillDepth(view: MarkView): MarkView {
  return view.depth ? { ...view, depth: { build: 1, sweep: null, alpha: view.depth.alpha } } : view;
}

function paintScene(target: Target, layers: Layers, palette: GrainPalette): void {
  target.pixels.fill(0);
  const { columns, rows } = layers.building;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const hue = grainAt(layers, x, y);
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

class EvidenceStage implements SceneHandle {
  private readonly reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly dark = window.matchMedia('(prefers-color-scheme: dark)');
  private readonly sizeWatch?: ResizeObserver;
  private readonly screenWatch?: IntersectionObserver;
  private readonly seed = Math.floor(Math.random() * 997);
  private palette: GrainPalette;
  private layout: BuildingLayout | null = null;
  private building: Ink | null = null;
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
    this.marks = new ReportMarks(this.layout);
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
    this.building = drawBuilding(this.layout);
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
      return stillDepth(marks.view(time));
    }
    const still = new ReportMarks(layout);
    new StoryDirector(this.seed).play(still, layout, STORY_SEALED);
    still.step(Infinity);
    return still.view(STORY_SEALED);
  }

  private draw(now: number): void {
    const { layout, building, over, image } = this;
    const time = this.seconds(now);
    const view = this.viewAt(time);
    if (!layout || !building || !over || !image || !view) return;
    over.cover.fill(0);
    over.solid.fill(0);
    drawBuildingLife(over, layout, time, !this.moving());
    drawMarks(over, building, { layout, view, time });
    const look: Look = { zone: view.zone, focus: view.focus, flash: view.flash, hue: view.hue };
    const target = {
      pixels: image.data,
      width: image.width,
      height: image.height,
      ratio: this.ratio,
    };
    paintScene(target, { building, over, look }, this.palette);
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
