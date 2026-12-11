import {
  blink,
  clamp,
  hash,
  inkBeam,
  inkBox,
  inkLight,
  inkLine,
  inkMark,
  inkSolid,
  inkTriangle,
  lerp,
  phaseOf,
  smooth,
  type Ink,
  type Paint,
  type Segment,
} from '@/shared/lib/grain-ink';

/**
 * The machines of the grain sites. On the Programa's (features/schedule/lib/grain-site.ts), under
 * the bars: an excavator digging a trench at the start of the calendar, where the earthworks go,
 * and a concrete mixer truck that backs in under the program, pours from its chute while its drum
 * turns faster, and drives off, to come back a while later. By Evidencia's finished obra
 * (features/evidence), the mixer stands parked, its drum turning. Like the cranes they are Polar
 * steel with Glacial glass, and a Racing beacon blinks on the excavator's cab and on the truck's
 * while it moves.
 *
 * They are drawn in their own units, a little larger than the cranes would have them so they read
 * on the stage: x from the machine's left end, y up from the ground.
 */

/** How large the machines are drawn on a stage `columns` wide: larger on a wide one. */
export function vehicleScale(columns: number): number {
  return columns >= 640 ? 1.6 : 1.25;
}

/** How tall the lane under the bars is: the machines' height and a little air. */
export function laneHeight(columns: number): number {
  return Math.round(27 * vehicleScale(columns)) + 6;
}

/** Where the machines work: the ground, the left end of the excavator, the truck's stop. */
export type Yard = { ground: number; excavator: number; stop: number; exit: number; scale: number };

/** The yard of a stage `columns` wide whose bars run from `x0` to `x1`. */
export function yardOf(area: { ground: number; x0: number; x1: number }, columns: number): Yard {
  return {
    ground: area.ground,
    excavator: Math.round(area.x0 + Math.max(2, (area.x1 - area.x0) * 0.02)),
    stop: Math.round(lerp(area.x0, area.x1, 0.5)),
    exit: columns + 4,
    scale: vehicleScale(columns),
  };
}

/** A machine's drawing: its left end on the stage, the ground under it, and its scale. */
type Pen = { ink: Ink; x: number; ground: number; scale: number };

type Point = readonly [number, number];

/** A point of the machine, in its units, on the stage. */
function at(pen: Pen, [x, y]: Point): Point {
  return [pen.x + x * pen.scale, pen.ground - y * pen.scale];
}

const STEEL: Paint = { cover: 1, hue: 'polar' };
const PLATE: Paint = { cover: 0.42, hue: 'polar' };
const DRUM: Paint = { cover: 0.28, hue: 'polar' };
const DETAIL: Paint = { cover: 0.72, hue: 'polar' };
const GLASS: Paint = { cover: 0.85, hue: 'glacial' };
const EARTH: Paint = { cover: 0.55, hue: 'polar' };

/** A line of the machine: steel two pixels thick, details one. */
function line(pen: Pen, from: Point, to: Point, paint: Paint = STEEL): void {
  const [a, b] = [at(pen, from), at(pen, to)];
  const segment: Segment = [a[0], a[1], b[0], b[1]];
  if (paint === STEEL && pen.scale >= 1.5) inkBeam(pen.ink, segment, paint);
  else inkLine(pen.ink, segment, paint);
}

/** A rectangle of the machine, in its units: its left, its foot, its width and its height. */
type Area = readonly [x: number, y: number, width: number, height: number];

/** The area on the stage, its top left first. */
function rectOf(pen: Pen, [x, y, width, height]: Area) {
  const [left, top] = at(pen, [x, y + height]);
  return [left, top, width * pen.scale, height * pen.scale] as const;
}

/** A panel of the machine: filled, rimmed, and hiding what is behind it. */
function panel(pen: Pen, area: Area, fill = PLATE): void {
  const rect = rectOf(pen, area);
  inkSolid(pen.ink, rect);
  inkBox(pen.ink, rect, fill);
  const [x0, y0, width, height] = area;
  const [x1, y1] = [x0 + width, y0 + height];
  line(pen, [x0, y0], [x1, y0]);
  line(pen, [x0, y1], [x1, y1]);
  line(pen, [x0, y0], [x0, y1]);
  line(pen, [x1, y0], [x1, y1]);
}

/** Glass in a panel. */
function glass(pen: Pen, area: Area): void {
  inkBox(pen.ink, rectOf(pen, area), GLASS);
}

/** A ring of radius `r` (in the machine's units) round `centre`, solid inside. */
function ring(pen: Pen, centre: Point, r: number, paint: Paint): void {
  const [x, y] = at(pen, centre);
  const radius = r * pen.scale;
  inkSolid(pen.ink, [x - radius, y - radius, 2 * radius, 2 * radius]);
  const steps = Math.ceil(radius * 8);
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2;
    inkMark(pen.ink, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, paint);
  }
}

/** Seconds of the truck's round: backing in, pouring, driving off and away. */
export const MIXER_SECONDS = 24;

/** Where the truck is in its round (its rear end), how its drum and chute stand. */
export type MixerPose = { x: number; spin: number; chute: number; pour: number; moving: boolean };

/** The truck `time` seconds into the site, `null` while away; parked at its stop when still. */
export function mixerPose(yard: Yard, time: number, parked = false): MixerPose | null {
  if (parked) return { x: yard.stop, spin: 0.2, chute: 1, pour: 0, moving: false };
  const p = phaseOf(time, MIXER_SECONDS);
  // The drum turns slowly all along, and faster while it pours.
  const spin = time * 0.4 + 0.8 * MIXER_SECONDS * clamp(p - 0.25, 0, 0.25);
  if (p < 0.17) {
    const k = 1 - (1 - p / 0.17) ** 3;
    return { x: lerp(yard.exit, yard.stop, k), spin, chute: 0, pour: 0, moving: true };
  }
  if (p < 0.55) {
    const chute = smooth((p - 0.17) / 0.06) * (1 - smooth((p - 0.5) / 0.05));
    const pour = smooth((p - 0.24) / 0.02) * (1 - smooth((p - 0.48) / 0.02));
    return { x: yard.stop, spin, chute, pour, moving: false };
  }
  if (p < 0.72) {
    const k = ((p - 0.55) / 0.17) ** 3;
    return { x: lerp(yard.stop, yard.exit, k), spin, chute: 0, pour: 0, moving: true };
  }
  return null;
}

/** A wheel rolling with the truck: its tyre, its hub and a spoke turning as it goes. */
function wheel(pen: Pen, centre: Point, turn: number): void {
  ring(pen, centre, 3.6, STEEL);
  ring(pen, centre, 1.4, DETAIL);
  const [dx, dy] = [Math.cos(turn) * 2.6, Math.sin(turn) * 2.6];
  line(pen, [centre[0] - dx, centre[1] - dy], [centre[0] + dx, centre[1] + dy], DETAIL);
}

/** The drum, an ellipse tipped up at the rear, its spiral fins sliding along it as it turns. */
function drum(pen: Pen, centre: Point, spin: number): void {
  const [a, b, tilt] = [15 * pen.scale, 7 * pen.scale, 0.2];
  const [cx, cy] = at(pen, centre);
  const [ux, uy, vx, vy] = [Math.cos(tilt), Math.sin(tilt), -Math.sin(tilt), Math.cos(tilt)];
  for (let y = -Math.ceil(b * 1.6); y <= b * 1.6; y += 1) {
    for (let x = -Math.ceil(a * 1.1); x <= a * 1.1; x += 1) {
      const [s, t] = [(x * ux + y * uy) / a, (x * vx + y * vy) / b];
      if (s * s + t * t > 1) continue;
      inkSolid(pen.ink, [cx + x, cy + y, 0, 0]);
      inkMark(pen.ink, cx + x, cy + y, DRUM);
    }
  }
  const steps = Math.ceil(a * 6);
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2;
    const [s, t] = [Math.cos(angle) * a, Math.sin(angle) * b];
    for (const k of [1, 0.92]) {
      inkMark(pen.ink, cx + k * (s * ux + t * vx), cy + k * (s * uy + t * vy), STEEL);
    }
  }
  for (let k = 0; k < 4; k += 1) {
    const s = phaseOf(k / 4 + spin, 1) * 2 - 1;
    const h = Math.sqrt(Math.max(0, 1 - s * s)) * b * 0.85;
    const [px, py] = [cx + s * a * ux, cy + s * a * uy];
    inkBeam(
      pen.ink,
      [px - 2 * ux - h * vx, py - 2 * uy - h * vy, px + 2 * ux + h * vx, py + 2 * uy + h * vy],
      { cover: 0.9, hue: 'polar' },
    );
  }
}

/** The chute at the drum's mouth, folded up on the road and swung down to pour. */
function chuteEnd(chute: number): Point {
  const angle = lerp(2.3, -2.45, chute);
  const length = lerp(7, 10, chute);
  return [4 + Math.cos(angle) * length, 15 + Math.sin(angle) * length];
}

/** Concrete falling from the chute in a stream of grain, onto a low heap. */
function pour(pen: Pen, from: Point, time: number): void {
  const [x, y] = at(pen, from);
  const fall = Math.max(1, pen.ground - y);
  for (let k = 0; k < 10; k += 1) {
    const drop = (time * 42 + k * (fall / 10)) % fall;
    const jitter = (hash(k, Math.floor(time * 12)) * 2 - 1) * pen.scale;
    inkMark(pen.ink, x + jitter, y + drop, EARTH);
  }
  for (let i = -5; i <= 5; i += 1) {
    const height = Math.round(3 * (1 - (i / 6) ** 2) * pen.scale);
    inkLine(
      pen.ink,
      [x + i * pen.scale, pen.ground - 1 - height, x + i * pen.scale, pen.ground - 1],
      EARTH,
    );
  }
}

/**
 * The mixer truck on `ground`, drawn `scale` times its units, rear end at `pose.x`, facing right:
 * cab, chassis, wheels, drum and chute.
 */
export function drawMixer(
  ink: Ink,
  { ground, scale }: Pick<Yard, 'ground' | 'scale'>,
  pose: MixerPose,
  time: number,
): void {
  const pen: Pen = { ink, x: Math.round(pose.x), ground, scale };
  panel(pen, [1, 8, 52, 2.5], PLATE);
  const turn = pose.x / (3.6 * scale);
  for (const x of [11, 19.5, 45]) wheel(pen, [x, 4], turn);
  panel(pen, [41, 10, 12, 12]);
  glass(pen, [46, 15, 5, 5]);
  line(pen, [44, 11], [44, 17], DETAIL);
  line(pen, [10, 11], [13, 13], DETAIL);
  line(pen, [34, 11], [33, 13], DETAIL);
  drum(pen, [23, 18], pose.spin);
  line(pen, [3, 25], [6, 21]);
  line(pen, [6, 21], [9, 25]);
  const end = chuteEnd(pose.chute);
  line(pen, [4, 15], end);
  if (pose.pour > 0.05) pour(pen, end, time);
  if (pose.moving) inkLight(ink, at(pen, [47, 24.5]), { cover: blink(time * 2, 0), hue: 'racing' });
}

/** The excavator's arm at a moment: boom, stick and bucket angles, in radians from the right. */
type Arm = readonly [boom: number, stick: number, bucket: number];

/** Seconds of a dig: down into the trench, scoop, raise, out over the spoil and dump. */
export const DIG_SECONDS = 5.6;

/* Angles on the stage, y down: a boom of -1 points up and to the right. */
const DIG: readonly (readonly [at: number, ...arm: Arm])[] = [
  [0, -0.62, 0.35, 1.1],
  [0.22, -0.18, 1.2, 1.55],
  [0.4, -0.28, 1.8, -0.5],
  [0.6, -1, 1.2, -0.7],
  [0.74, -0.55, 0.15, -0.5],
  [0.84, -0.55, 0.15, 1.2],
  [1, -0.62, 0.35, 1.1],
];

/** The arm `t` of the way (0 to 1) through a dig, easing in and out of each move. */
export function armAt(t: number): Arm {
  const next = Math.max(
    1,
    DIG.findIndex(([key]) => key >= t),
  );
  const [t0, ...a] = DIG[next - 1] ?? DIG[0] ?? [0, 0, 0, 0];
  const [t1, ...b] = DIG[next] ?? [1, ...a];
  const k = smooth((t - t0) / Math.max(1e-6, t1 - t0));
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
}

/** From `[x, y]` on the stage, `length` along `angle`. */
function reach([x, y]: Point, angle: number, length: number): Point {
  return [x + Math.cos(angle) * length, y + Math.sin(angle) * length];
}

/** The boom, its ram, the stick and the bucket, from the pivot at the front of the house. */
function drawArm(pen: Pen, arm: Arm): { lip: Point; bucket: Point } {
  const [boom, stick, bucket] = arm;
  const s = pen.scale;
  const pivot = at(pen, [25, 12]);
  const elbow = reach(pivot, boom, 22 * s);
  const wrist = reach(elbow, stick, 17 * s);
  const back = reach(wrist, bucket, 5 * s);
  const lip = reach(back, bucket + 1.9, 5 * s);
  const ram = reach(pivot, boom, 12 * s);
  const base = at(pen, [22, 8]);
  inkBeam(pen.ink, [pivot[0], pivot[1], elbow[0], elbow[1]], STEEL);
  inkBeam(pen.ink, [elbow[0], elbow[1], wrist[0], wrist[1]], STEEL);
  inkLine(pen.ink, [base[0], base[1], ram[0], ram[1]], DETAIL);
  inkTriangle(pen.ink, [wrist, back, lip], PLATE);
  inkBeam(pen.ink, [wrist[0], wrist[1], back[0], back[1]], STEEL);
  inkBeam(pen.ink, [back[0], back[1], lip[0], lip[1]], STEEL);
  inkLine(pen.ink, [lip[0], lip[1], wrist[0], wrist[1]], DETAIL);
  return { lip, bucket: back };
}

/** The tracks: a long loop round its sprocket and idler, with its rollers inside. */
function tracks(pen: Pen): void {
  const [r, from, to] = [2.6, 2.6, 27.4];
  const rect = rectOf(pen, [from, 1, to - from, 2 * r]);
  inkSolid(pen.ink, rect);
  inkBox(pen.ink, rect, PLATE);
  line(pen, [from, 1], [to, 1]);
  line(pen, [from, 1 + 2 * r], [to, 1 + 2 * r]);
  for (const end of [from, to]) {
    ring(pen, [end, 1 + r], r, STEEL);
    ring(pen, [end, 1 + r], 1, DETAIL);
  }
  for (const x of [9, 15, 21]) ring(pen, [x, 1 + r], 1.2, DETAIL);
}

/** The spoil: what was dug, heaped past the trench. */
function spoil(pen: Pen, centre: number): void {
  for (let i = -8; i <= 8; i += 0.5) {
    const height = 4.5 * (1 - (i / 9) ** 2);
    line(pen, [centre + i, 0.5], [centre + i, height], EARTH);
    const [x, y] = at(pen, [centre + i, height]);
    inkMark(pen.ink, x, y, DETAIL);
  }
}

/** The trench: a gap in the ground with its walls and a floor of loose earth. */
function trench(pen: Pen, [from, to]: Point): void {
  const [left, ground] = at(pen, [from, 0]);
  const [right] = at(pen, [to, 0]);
  inkSolid(pen.ink, [left, ground, right - left, 1]);
  inkLine(pen.ink, [left, ground, left + 1, ground + 5], DETAIL);
  inkLine(pen.ink, [right, ground, right - 1, ground + 5], DETAIL);
  inkLine(pen.ink, [left + 2, ground + 6, right - 2, ground + 6], EARTH);
}

/** Earth in the bucket while it is carried, and falling onto the spoil as it is dumped. */
function earth(pen: Pen, t: number, { lip, bucket }: { lip: Point; bucket: Point }): void {
  if (t >= 0.4 && t < 0.86) {
    for (let k = 0; k < 5; k += 1) {
      inkMark(pen.ink, lerp(bucket[0], lip[0], k / 4), bucket[1] - 1, EARTH);
    }
  }
  const f = (t - 0.82) / 0.14;
  if (f <= 0 || f >= 1) return;
  for (let k = 0; k < 6; k += 1) {
    const drop = clamp(f - k * 0.05, 0, 1);
    inkMark(pen.ink, lip[0] + (k - 2.5) * 1.2, lip[1] + 22 * drop * drop, EARTH);
  }
}

/** The excavator, its tracks' left end at `yard.excavator`, facing right, `t` through a dig. */
function drawExcavator(ink: Ink, yard: Yard, t: number, time: number): void {
  const pen: Pen = { ink, x: yard.excavator, ground: yard.ground, scale: yard.scale };
  trench(pen, [46, 57]);
  spoil(pen, 66);
  tracks(pen);
  panel(pen, [2, 7, 25, 6]);
  panel(pen, [15, 13, 10, 10]);
  glass(pen, [20, 15, 3, 6]);
  line(pen, [6, 14], [6, 17], DETAIL);
  inkLight(ink, at(pen, [20, 25]), { cover: blink(time, 0.6), hue: 'racing' });
  earth(pen, t, drawArm(pen, armAt(t)));
}

/** The machines at `time`; parked, as the stage holds still, the truck at its stop, the arm out. */
export function drawVehicles(ink: Ink, yard: Yard, time: number, parked = false): void {
  drawExcavator(ink, yard, parked ? 0 : phaseOf(time, DIG_SECONDS), parked ? 0 : time);
  const mixer = mixerPose(yard, time, parked);
  if (mixer) drawMixer(ink, yard, mixer, time);
}
