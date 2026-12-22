import { clamp, lerp, smooth } from '@/shared/lib/grain-ink';
import { FLOORS, type Box, type BuildingLayout } from './grain-building';

/**
 * Where Evidencia's scene looks in the report (grain-report.ts says when; the empty page always
 * looks at the whole scene). A photo added takes the camera near: by the corner where the obra's
 * depth is drawing, for the first, then onto what the shot frames as it fires, held a moment, and
 * back out. While the report is sent it goes near the obra section by section, a step every half
 * second: that corner, over the core; the right side, down to the pavement; then what the report
 * points at, or the tower's middle while it points at nothing. Once the report is saved, or sent
 * back, it goes back out. It goes no nearer than `NEAR`, so what it frames is always whole in view.
 */

/** The point of the scene at the middle of the view, and how near: 1 is the whole scene. */
export type Camera = { x: number; y: number; scale: number };

/** A photo being shot: what it frames, and whether it is the first, which draws the depth. */
export type Aim = { framed: Box; first: boolean };

/** How near the camera goes: lines a little under twice as thick, the scene still round them. */
const NEAR = 1.8;
/** How long each section of a move lasts, and how much of it the camera moves. */
export const SECTION_SECONDS = 0.5;
const MOVE = 0.32;
/** How long it takes to go back out to the whole obra. */
const OUT = 0.45;

export function wholeView({ columns, rows }: BuildingLayout): Camera {
  return { x: columns / 2, y: rows / 2, scale: 1 };
}

/** The camera that frames `box`, no nearer than `NEAR`, the view kept inside the scene. */
function framing({ columns, rows }: BuildingLayout, box: Box): Camera {
  const scale = clamp(Math.min(columns / box.w, rows / box.h), 1, NEAR);
  const [halfWide, halfTall] = [columns / (2 * scale), rows / (2 * scale)];
  return {
    x: clamp(box.x + box.w / 2, halfWide, columns - halfWide),
    y: clamp(box.y + box.h / 2, halfTall, rows - halfTall),
    scale,
  };
}

/** The corner where the obra's depth is drawn: the roof's end, the core's top and its depth. */
function cornerOf({ core, depth, levels, bay, floor }: BuildingLayout): Box {
  const roof = levels[FLOORS] ?? 0;
  return {
    x: core.x - bay * 3,
    y: core.y - depth - 6,
    w: core.w + bay * 3 + 2 * depth + 6,
    h: roof - core.y + depth + floor + 6,
  };
}

/** The obra's right side with its depth, from the wing's terrace down to the pavement. */
function sideOf({ core, end, depth, levels, ground, bay }: BuildingLayout): Box {
  const top = levels[3] ?? ground;
  return {
    x: core.x - bay,
    y: top - depth - 6,
    w: end - core.x + bay + 2 * depth + 8,
    h: ground - top + depth + 12,
  };
}

/** What the report points at, a bay and a floor round it, or the tower's middle floors. */
function placeOf(layout: BuildingLayout, zone: Box | null): Box {
  const { bay, floor, left, right, levels } = layout;
  if (zone) {
    return { x: zone.x - bay, y: zone.y - floor, w: zone.w + 2 * bay, h: zone.h + 2 * floor };
  }
  const [top, bottom] = [levels[6] ?? 0, levels[3] ?? 0];
  return { x: left + bay, y: top, w: right - left - 2 * bay, h: bottom - top };
}

/** The tour's sections, in order: the depth's corner over the core, the right side, the place. */
export function sectionsOf(layout: BuildingLayout, zone: Box | null): Camera[] {
  return [cornerOf(layout), sideOf(layout), placeOf(layout, zone)].map((box) =>
    framing(layout, box),
  );
}

/** Between two cameras: the middle eased, and the nearness on its logarithm, so it zooms evenly. */
function between(from: Camera, to: Camera, t: number): Camera {
  const k = smooth(t);
  return {
    x: lerp(from.x, to.x, k),
    y: lerp(from.y, to.y, k),
    scale: Math.exp(lerp(Math.log(from.scale), Math.log(to.scale), k)),
  };
}

/** The camera `age` seconds along `stops`: from `from` to each in turn, then held at the last. */
function along(from: Camera, stops: readonly Camera[], age: number): Camera {
  const step = Math.max(0, Math.floor(age / SECTION_SECONDS));
  const last = stops.length - 1;
  const to = stops[Math.min(step, last)] ?? from;
  const before = step === 0 ? from : (stops[Math.min(step - 1, last)] ?? from);
  return between(before, to, (age - step * SECTION_SECONDS) / MOVE);
}

/** How long the camera takes to reach a shot: by the obra's corner first, for the first photo. */
export function aimSeconds(first: boolean): number {
  return (first ? SECTION_SECONDS : 0) + MOVE;
}

/**
 * The camera `age` seconds after a photo was added, from `from`: by the corner while the obra's
 * depth draws, for the first; near what the shot frames as it fires (`aimSeconds`), held for the
 * flash and the corners; then back out to the whole obra.
 */
export function shooting(layout: BuildingLayout, aim: Aim, age: number, from: Camera): Camera {
  const shot = framing(layout, placeOf(layout, aim.framed));
  const corner = aim.first ? [framing(layout, cornerOf(layout))] : [];
  return along(from, [...corner, shot, shot, wholeView(layout)], age);
}

/**
 * The camera `age` seconds into sending, from `from`: into the first section, then on to each next
 * one, and round again for as long as the report is on its way.
 */
export function touring(
  layout: BuildingLayout,
  zone: Box | null,
  age: number,
  from: Camera = wholeView(layout),
): Camera {
  const sections = sectionsOf(layout, zone);
  const step = Math.max(0, Math.floor(age / SECTION_SECONDS));
  const to = sections[step % sections.length] ?? from;
  const before = step === 0 ? from : (sections[(step - 1) % sections.length] ?? to);
  return between(before, to, (age - step * SECTION_SECONDS) / MOVE);
}

/** Back out to the whole scene from `from`, `since` seconds after the sending ended. */
export function goingOut(layout: BuildingLayout, from: Camera, since: number): Camera {
  return between(from, wholeView(layout), since / OUT);
}
