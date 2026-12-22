import { craneAt, drawCraneFrame, drawTackle, type Crane } from '@/shared/lib/grain-crane';
import {
  blink,
  inkLight,
  inkLine,
  lerp,
  phaseOf,
  smooth,
  type Ink,
  type Paint,
} from '@/shared/lib/grain-ink';
import { drawMixer } from '@/shared/lib/grain-vehicles';
import { FLOORS, mastOf, type BuildingLayout, type Point } from './grain-building';

/**
 * What stands round Evidencia's finished obra (grain-building.ts), where its scene keeps the room:
 * a tower crane at its left, its jib over the roof's first bays, its hook running out and down to
 * the roof, between its mast and the plant room, back, and down by the mast; a concrete mixer truck
 * parked at its right past the obra's depth (grain-depth.ts), its drum turning; and street lamps on
 * the pavement, clear of both. They are the Programa's machines (shared/lib/grain-crane.ts,
 * shared/lib/grain-vehicles.ts): Polar steel and Glacial glass, the truck about as tall as the shop
 * floor. The crane's light blinks in Polar, as Racing is kept for what is critical.
 */

export type ObraYard = {
  crane: Crane | null;
  /** Where the mixer's rear end stands, if it fits. */
  mixer: number | null;
  lamps: number[];
  /** How large the mixer is drawn, its units to the pixel. */
  scale: number;
};

/** The mixer's length in its own units (grain-vehicles.ts). */
const MIXER_LENGTH = 53;
/** The least room at the obra's left for the crane: its counter-jib, its mast and its hook. */
const CRANE_ROOM = 120;
/** Seconds of the hook's round: out over the roof, down, back, down by the mast. */
export const CRANE_SECONDS = 18;

const POLE: Paint = { cover: 0.44, hue: 'polar' };
const LAMP: Paint = { cover: 0.9, hue: 'polar' };

/** The crane at the obra's left, its jib over the roof's first bays, over the obra's depth. */
function craneOf({ left, bay, floor, levels, depth }: BuildingLayout): Crane | null {
  if (left < CRANE_ROOM) return null;
  const roof = levels[FLOORS] ?? 0;
  const mast = Math.round(left - Math.min(bay * 3 + 10, left - 50));
  const top = Math.round(Math.max(22, roof - depth - floor * 0.6));
  return craneAt(mast, top, Math.round(left + bay * 1.8), mast);
}

/** Where the hook goes down to on the roof: between the roof's mast and the plant room. */
export function dropOf(layout: BuildingLayout): Point {
  return {
    x: Math.round((mastOf(layout).x + layout.plant.x) / 2),
    y: (layout.levels[FLOORS] ?? 0) - 8,
  };
}

/** Where the mixer's rear end stands at the obra's right, past its depth, if it fits. */
function mixerOf({ end, depth, columns }: BuildingLayout, scale: number): number | null {
  const rear = Math.round(end + 2 * depth + 12);
  return rear + MIXER_LENGTH * scale + 6 <= columns ? rear : null;
}

/** A lamp left of the crane, or by the obra without one, and one past the mixer, or the depth. */
function lampsOf(layout: BuildingLayout, crane: Crane | null, mixer: number | null, scale: number) {
  const { left, end, depth, bay, columns } = layout;
  const near = crane ? crane.counter - 24 : left - Math.round(bay * 2.4);
  const far = mixer === null ? end + 2 * depth + 16 : mixer + MIXER_LENGTH * scale + 22;
  return [near, Math.round(far)].filter((x) => x > 8 && x < columns - 8);
}

/** The yard round the obra laid out on `layout`. */
export function yardOf(layout: BuildingLayout): ObraYard {
  const scale = layout.floor / 20;
  const crane = craneOf(layout);
  const mixer = mixerOf(layout, scale);
  return { crane, mixer, lamps: lampsOf(layout, crane, mixer, scale), scale };
}

function drawLamp(ink: Ink, x: number, { ground, floor }: BuildingLayout): void {
  const top = ground - Math.round(floor * 1.5);
  inkLine(ink, [x, ground, x, top], POLE);
  inkLine(ink, [x, top, x + 3, top], POLE);
  inkLight(ink, [x + 3, top + 2], LAMP);
}

/** What stands still of the yard, drawn once for each size: the crane's frame and the lamps. */
export function drawYard(ink: Ink, layout: BuildingLayout, yard: ObraYard): void {
  if (yard.crane) drawCraneFrame(ink, yard.crane, layout.ground);
  for (const x of yard.lamps) drawLamp(ink, x, layout);
}

/**
 * The crane's trolley and hook `time` seconds into the yard: the hook down by the mast, raised,
 * run out over the roof and lowered to it, raised, run back and lowered again.
 */
export function tackleAt(crane: Crane, layout: BuildingLayout, time: number) {
  const p = phaseOf(time, CRANE_SECONDS);
  const out = smooth((p - 0.12) / 0.26) * (1 - smooth((p - 0.62) / 0.26));
  const lowered = Math.max(
    1 - smooth((p - 0.04) / 0.08),
    smooth((p - 0.38) / 0.08) * (1 - smooth((p - 0.54) / 0.08)),
    smooth((p - 0.88) / 0.08),
  );
  const drop = dropOf(layout);
  return {
    trolley: lerp(crane.pickup, drop.x, out),
    hook: lerp(crane.top + 12, lerp(layout.ground - 22, drop.y, out), lowered),
  };
}

/** What moves in the yard at `time`: the crane's hook and its light, the mixer's drum; or held. */
export function drawYardLife(
  ink: Ink,
  layout: BuildingLayout,
  yard: ObraYard,
  { time, still }: { time: number; still: boolean },
): void {
  const { crane, mixer, scale } = yard;
  if (crane) {
    const { trolley, hook } = tackleAt(crane, layout, still ? CRANE_SECONDS * 0.46 : time);
    drawTackle(ink, crane, trolley, [trolley, hook]);
    const light = still ? 0.9 : blink(time, 0.6);
    inkLight(ink, [crane.mast, crane.peak - 2], { cover: light, hue: 'polar' });
  }
  if (mixer === null) return;
  const pose = { x: mixer, spin: still ? 0.2 : time * 0.35, chute: 0, pour: 0, moving: false };
  drawMixer(ink, { ground: layout.ground, scale }, pose, time);
}
