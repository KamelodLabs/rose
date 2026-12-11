import { inkMark, lerp, smooth, type Ink, type Paint } from '@/shared/lib/grain-ink';
import { FLOORS, type BuildingLayout, type Point } from './grain-building';

/**
 * The obra's depth, which Evidencia's scene draws while a report is sent (grain-report.ts says
 * when): an architect's traces that give the finished obra its volume, seen from above its right.
 * Everything runs back two pixels to the right for each one up, as far as the layout's `depth`:
 * the tower's roof, from its left edge back to where the core, taller, hides it, crossed by the
 * axes; the core's top and its right side, crossed by the slabs; the wing's terrace and its right
 * side. The edges come first, then the back edges, then the slabs and the axes, one after another,
 * and the sides shade in.
 */

/** How far the traces are built (0 to 1, and on) and how strong they are. */
export type DepthView = { build: number; alpha: number };

/** Whether a point is behind something that stands in front of it. */
type Hidden = (x: number, y: number) => boolean;

/** A trace: from a corner back to where it ends, growing from `at` into the build. */
type Trace = { from: Point; to: Point; at: number; paint: Paint; hidden?: Hidden };

/** A side that shows: its front edge, from `top` down to `bottom` at `x`. */
type Side = { x: number; top: number; bottom: number };

/** Each trace grows over this much of the build; the last starts by 0.6, all are done by 0.9. */
const GROW = 0.3;
const SHADE_AT = 0.55;

const EDGE: Paint = { cover: 0.78, hue: 'glacial' };
const BACK: Paint = { cover: 0.6, hue: 'glacial' };
const LINE: Paint = { cover: 0.42, hue: 'glacial' };
const SHADE: Paint = { cover: 0.06, hue: 'glacial' };

/** The point `rise` back from (x, y): two to the right for each one up. */
function back(x: number, y: number, rise: number): Point {
  return { x: x + 2 * rise, y: y - rise };
}

/** A line from `from` back as far as the obra runs. */
function receding(from: Point, rise: number, at: number, paint: Paint): Trace {
  return { from, to: back(from.x, from.y, rise), at, paint };
}

/**
 * Whether a point of the tower's roof is behind the core, which rises over it at its right: past
 * the core's front up to its top, past its top's left edge above that.
 */
function behindCore({ core }: BuildingLayout): Hidden {
  return (x, y) => x > core.x + 2 * Math.max(0, core.y - y);
}

/** The tower's roof: its left edge back, its back edge and the axes until the core hides them. */
function roofTraces(layout: BuildingLayout): Trace[] {
  const { left, right, levels, axes, depth } = layout;
  const roof = levels[FLOORS] ?? 0;
  const hidden = behindCore(layout);
  return [
    receding({ x: left, y: roof }, depth, 0, EDGE),
    { from: back(left, roof, depth), to: back(right, roof, depth), at: 0.3, paint: BACK, hidden },
    ...axes.slice(1, -1).map((x, index) => ({
      ...receding({ x, y: roof }, depth, 0.42 + index * 0.018, LINE),
      hidden,
    })),
  ];
}

/** The sides that show at the right: the core's over the wing (or to the ground), the wing's. */
function sidesOf({ core, wing, ground }: BuildingLayout): Side[] {
  const coreSide = { x: core.x + core.w, top: core.y, bottom: wing ? wing.y : ground };
  return wing ? [coreSide, { x: wing.x + wing.w, top: wing.y, bottom: ground }] : [coreSide];
}

/** A side's back edge, its foot back and its slabs back. */
function sideTraces(side: Side, levels: readonly number[], rise: number): Trace[] {
  const slabs = levels.filter((y) => y > side.top && y < side.bottom);
  return [
    {
      from: back(side.x, side.top, rise),
      to: back(side.x, side.bottom, rise),
      at: 0.3,
      paint: BACK,
    },
    receding({ x: side.x, y: side.bottom }, rise, 0.04, EDGE),
    ...slabs.map((y, index) => receding({ x: side.x, y }, rise, 0.42 + index * 0.025, LINE)),
  ];
}

/** A top, from `x0` to `x1` at `y`: its two edges back and its back edge. */
function topTraces(x0: number, x1: number, y: number, rise: number): Trace[] {
  return [
    receding({ x: x0, y }, rise, 0.06, EDGE),
    receding({ x: x1, y }, rise, 0.08, EDGE),
    { from: back(x0, y, rise), to: back(x1, y, rise), at: 0.3, paint: BACK },
  ];
}

/** Every trace of the obra's depth. */
function depthTraces(layout: BuildingLayout): Trace[] {
  const { core, wing, levels, depth } = layout;
  const slabs = levels.slice(1);
  return [
    ...roofTraces(layout),
    ...topTraces(core.x, core.x + core.w, core.y, depth),
    ...(wing ? topTraces(wing.x, wing.x + wing.w, wing.y, depth) : []),
    ...sidesOf(layout).flatMap((side) => sideTraces(side, slabs, depth)),
  ];
}

/** The first `grown` of a trace, grain for grain as the whole line lays it, but where hidden. */
function drawGrown(ink: Ink, trace: Trace, grown: number, paint: Paint): void {
  const { from, to, hidden } = trace;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y))));
  const reach = Math.round(steps * grown);
  for (let step = 0; step <= reach; step += 1) {
    const [x, y] = [lerp(from.x, to.x, step / steps), lerp(from.y, to.y, step / steps)];
    if (!hidden?.(x, y)) inkMark(ink, x, y, paint);
  }
}

/** A side shading in: a faint stipple between its front edge and its back. */
function drawShade(ink: Ink, side: Side, rise: number, cover: number): void {
  const paint: Paint = { cover, hue: SHADE.hue };
  for (let x = side.x + 1; x < side.x + 2 * rise; x += 1) {
    const lift = (x - side.x) / 2;
    for (let y = Math.ceil(side.top - lift) + 1; y < side.bottom - lift; y += 1) {
      inkMark(ink, x, y, paint);
    }
  }
}

/** The obra's depth, as far as `view` has built it. */
export function drawDepth(ink: Ink, layout: BuildingLayout, view: DepthView): void {
  if (layout.depth < 4 || view.alpha <= 0.01) return;
  const shade = smooth((view.build - SHADE_AT) / GROW) * view.alpha;
  if (shade > 0) {
    for (const side of sidesOf(layout)) drawShade(ink, side, layout.depth, SHADE.cover * shade);
  }
  for (const trace of depthTraces(layout)) {
    const grown = smooth((view.build - trace.at) / GROW);
    if (grown <= 0) continue;
    drawGrown(ink, trace, grown, { cover: trace.paint.cover * view.alpha, hue: trace.paint.hue });
  }
}
