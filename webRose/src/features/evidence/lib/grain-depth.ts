import {
  inkLine,
  inkMark,
  lerp,
  smooth,
  type Ink,
  type Paint,
  type Segment,
} from '@/shared/lib/grain-ink';
import { FLOORS, type BuildingLayout, type Point } from './grain-building';

/**
 * The obra's depth, which Evidencia's scene draws while a report is sent (grain-report.ts says
 * when): an architect's traces that give the finished obra its volume, seen from above its left.
 * Its edges run back from its corners, two pixels to the left for each one up; the back edges
 * close its side and its roof; the slabs cross its side and the axes its roof, one after another,
 * and the side shades in. Built, a plane sweeps through it from the facade to the back while the
 * report is on its way. The glazed core, taller, runs back as far as the sky lets it; the wing's
 * terrace runs back until the core hides it.
 */

/** How far the traces are built (0 to 1), where the sweep is (0 to 1, front to back), how strong. */
export type DepthView = { build: number; sweep: number | null; alpha: number };

/** A trace: from a corner back to where it ends, growing from `at` into the build. */
type Trace = { from: Point; to: Point; at: number; paint: Paint };

/** Each trace grows over this much of the build; the last starts by 0.6, all are done by 0.9. */
const GROW = 0.3;
const SHADE_AT = 0.55;

const EDGE: Paint = { cover: 0.78, hue: 'glacial' };
const BACK: Paint = { cover: 0.6, hue: 'glacial' };
const LINE: Paint = { cover: 0.42, hue: 'glacial' };
const SHADE: Paint = { cover: 0.06, hue: 'glacial' };
const SWEEP: Paint = { cover: 0.9, hue: 'polar' };

/** How far the tower runs back, in pixels up (and twice as many to the left), inside the scene. */
export function depthOf(layout: BuildingLayout): number {
  const roof = layout.levels[FLOORS] ?? 0;
  return Math.max(0, Math.floor(Math.min(roof - 6, layout.floor * 1.4, (layout.left - 8) / 2)));
}

/** How far the core runs back: as far as the tower, unless the sky above it is short. */
function coreDepthOf({ core, levels }: BuildingLayout, rise: number): number {
  const roof = levels[FLOORS] ?? 0;
  return core.y < roof ? Math.max(0, Math.min(rise, core.y - 3)) : 0;
}

/** The point `rise` back from (x, y): two to the left for each one up. */
function back(x: number, y: number, rise: number): Point {
  return { x: x - 2 * rise, y: y - rise };
}

/** The tower's traces: its three edges running back, its back edges, its slabs and its axes. */
function towerTraces({ left, right, ground, levels, axes }: BuildingLayout, rise: number): Trace[] {
  const roof = levels[FLOORS] ?? 0;
  const corner = back(left, roof, rise);
  return [
    { from: { x: left, y: roof }, to: corner, at: 0, paint: EDGE },
    { from: { x: left, y: ground }, to: back(left, ground, rise), at: 0.04, paint: EDGE },
    { from: { x: right, y: roof }, to: back(right, roof, rise), at: 0.08, paint: EDGE },
    { from: corner, to: back(left, ground, rise), at: 0.3, paint: BACK },
    { from: corner, to: back(right, roof, rise), at: 0.3, paint: BACK },
    ...levels.slice(1, FLOORS).map((y, index) => ({
      from: { x: left, y },
      to: back(left, y, rise),
      at: 0.42 + index * 0.025,
      paint: LINE,
    })),
    ...axes.slice(1, -1).map((x, index) => ({
      from: { x, y: roof },
      to: back(x, roof, rise),
      at: 0.42 + index * 0.018,
      paint: LINE,
    })),
  ];
}

/** The core over the roof: its top's two edges back, its back edge and its side's. */
function coreTraces(layout: BuildingLayout, rise: number): Trace[] {
  const { core } = layout;
  const depth = coreDepthOf(layout, rise);
  if (depth < 3) return [];
  const corner = back(core.x, core.y, depth);
  const far = back(core.x + core.w, core.y, depth);
  return [
    { from: { x: core.x, y: core.y }, to: corner, at: 0.06, paint: EDGE },
    { from: { x: core.x + core.w, y: core.y }, to: far, at: 0.1, paint: EDGE },
    { from: corner, to: far, at: 0.32, paint: BACK },
    { from: corner, to: back(core.x, layout.levels[FLOORS] ?? 0, depth), at: 0.32, paint: BACK },
  ];
}

/** The wing's terrace: its far edge back, and its back edge until the core hides it. */
function wingTraces({ wing }: BuildingLayout, rise: number): Trace[] {
  if (!wing) return [];
  const end = wing.x + wing.w;
  const corner = back(end, wing.y, rise);
  if (corner.x <= wing.x) return [];
  return [
    { from: { x: end, y: wing.y }, to: corner, at: 0.1, paint: EDGE },
    { from: corner, to: { x: wing.x, y: corner.y }, at: 0.34, paint: BACK },
  ];
}

/** Every trace of the obra's depth, the tower `rise` back. */
function depthTraces(layout: BuildingLayout, rise: number): Trace[] {
  return [...towerTraces(layout, rise), ...coreTraces(layout, rise), ...wingTraces(layout, rise)];
}

/**
 * Where the sweep crosses the obra `depth` back, the tower being `rise` deep: down the sides that
 * show, across the roofs, the core's while it is that deep.
 */
function sweepAt(layout: BuildingLayout, rise: number, depth: number): Segment[] {
  const { left, right, ground, levels, core, wing } = layout;
  const roof = levels[FLOORS] ?? 0;
  const [x, y] = [left - 2 * depth, roof - depth];
  const segments: Segment[] = [
    [x, y, x, ground - depth],
    [x, y, right - 2 * depth, y],
  ];
  if (depth <= coreDepthOf(layout, rise)) {
    const [cx, cy] = [core.x - 2 * depth, core.y - depth];
    segments.push([cx, cy, cx, roof - depth], [cx, cy, cx + core.w, cy]);
  }
  if (wing && wing.w > 2 * depth) {
    segments.push([wing.x, wing.y - depth, wing.x + wing.w - 2 * depth, wing.y - depth]);
  }
  return segments;
}

/** The first `grown` of the line from `from` to `to`, grain for grain as the whole line lays it. */
function drawGrown(ink: Ink, [from, to]: readonly [Point, Point], grown: number, paint: Paint) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y))));
  const reach = Math.round(steps * grown);
  for (let step = 0; step <= reach; step += 1) {
    inkMark(ink, lerp(from.x, to.x, step / steps), lerp(from.y, to.y, step / steps), paint);
  }
}

/** The tower's side shading in: a faint stipple between its front edge and its back. */
function drawShade(ink: Ink, layout: BuildingLayout, rise: number, cover: number): void {
  const { left, ground, levels } = layout;
  const roof = levels[FLOORS] ?? 0;
  const paint: Paint = { cover, hue: SHADE.hue };
  for (let x = left - 2 * rise + 1; x < left; x += 1) {
    const lift = (left - x) / 2;
    for (let y = Math.ceil(roof - lift) + 1; y < ground - lift; y += 1) inkMark(ink, x, y, paint);
  }
}

/** The obra's depth as far as `view` has built it, and the plane sweeping through it. */
export function drawDepth(ink: Ink, layout: BuildingLayout, view: DepthView): void {
  const rise = depthOf(layout);
  if (rise < 4 || view.alpha <= 0.01) return;
  const shade = smooth((view.build - SHADE_AT) / GROW);
  if (shade > 0) drawShade(ink, layout, rise, SHADE.cover * shade * view.alpha);
  for (const trace of depthTraces(layout, rise)) {
    const grown = smooth((view.build - trace.at) / GROW);
    if (grown <= 0) continue;
    const paint = { cover: trace.paint.cover * view.alpha, hue: trace.paint.hue };
    drawGrown(ink, [trace.from, trace.to], grown, paint);
  }
  if (view.sweep === null) return;
  const paint = {
    cover: SWEEP.cover * Math.sin(Math.PI * view.sweep) * view.alpha,
    hue: SWEEP.hue,
  };
  for (const segment of sweepAt(layout, rise, rise * view.sweep)) inkLine(ink, segment, paint);
}
