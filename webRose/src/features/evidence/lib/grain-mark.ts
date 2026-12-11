import {
  clamp,
  inkAt,
  inkBeam,
  inkBox,
  inkLine,
  inkMark,
  inkSet,
  inkSolid,
  lerp,
  phaseOf,
  smooth,
  type Hue,
  type Ink,
  type Paint,
} from '@/shared/lib/grain-ink';
import type { IssueKind } from '../model/issue';
import { FLOORS, type Box, type BuildingLayout, type Point } from './grain-building';
import type { Camera } from './grain-camera';
import { drawDepth, type DepthView } from './grain-depth';
import { axisLetter, drawText, textWidth } from './grain-type';

/**
 * What a report draws over the obra in Evidencia's scene (grain-report.ts says what and when): the
 * silhouette of what it points at, traced round in dashes that march; the pin standing over it with
 * the kind's mark; the rings of its priority; the flash and corners of each photo, and its print
 * flying down to the report; the grain that rises while it is sent and the obra's depth
 * (grain-depth.ts); and, saved, the pin landing, a ring, a check and a scan up the obra. The
 * floors are numbered at the tower's side and the axes lettered under it, lit when the report
 * names them.
 */

export type PinView = { at: Point; lift: number; kind: IssueKind | null; alpha: number };
export type RingView = { at: Point; age: number; reach: number; hue: Hue };
export type PrintView = { outer: Box; framed: Box; alpha: number };
export type LabelView = { floor: number | null; axis: number | null; show: number };

export type MarkView = {
  /** What the report points at, and how strongly the rest of the obra steps back from it. */
  zone: Box | null;
  focus: number;
  /** The zone's outline: how much of it is drawn, its dashes' offset, how strong. */
  trace: { drawn: number; march: number; alpha: number } | null;
  /** While nothing is pointed at, a run of grain going round the obra: its head and strength. */
  comet: { zone: Box; head: number; alpha: number } | null;
  /** Racing for a critical report, Glacial otherwise. */
  hue: Hue;
  pin: PinView | null;
  rings: RingView[];
  /** 0 to 1, the photo's flash over the zone, and the corners of the shot while they show. */
  flash: number;
  corners: { open: number; alpha: number } | null;
  /** Seconds into sending, while the report is sent. */
  stream: number | null;
  /** The obra's depth, drawn while the report is sent. */
  depth: DepthView | null;
  /** Where the scene looks: near a photo's shot, round the obra while the report is sent. */
  camera: Camera;
  /** 0 to 1, the check drawn over the zone once it is saved, and the scan up the obra after it. */
  check: number;
  scan: { zone: Box; p: number } | null;
  labels: LabelView;
  prints: PrintView[];
};

/** The kinds' marks inside the pin, seven grains square: a crack, a warning, a clock, blocks, a square. */
const KIND_MARKS: Record<IssueKind | 'none', readonly string[]> = {
  quality: ['0000010', '0000100', '0001000', '0000100', '0001000', '0010000', '0100000'],
  safety: ['0011100', '0011100', '0011100', '0001000', '0001000', '0000000', '0001000'],
  delay: ['0011100', '0100010', '1001001', '1001101', '1000001', '0100010', '0011100'],
  material: ['0000000', '1111111', '1000100', '1111111', '0010001', '1111111', '0000000'],
  design: ['1000000', '1100000', '1010000', '1001000', '1000100', '1111110', '0000000'],
  none: ['0000000', '0000000', '0001000', '0011100', '0001000', '0000000', '0000000'],
};

/** The point `p` pixels round the box's outline, clockwise from its top left. */
function along(box: Box, p: number): Point {
  const { x, y, w, h } = box;
  if (p < w) return { x: x + p, y };
  if (p < w + h) return { x: x + w, y: y + p - w };
  if (p < 2 * w + h) return { x: x + w - (p - w - h), y: y + h };
  return { x, y: y + h - (p - 2 * w - h) };
}

function grown(box: Box, by: number): Box {
  return { x: box.x - by, y: box.y - by, w: box.w + by * 2, h: box.h + by * 2 };
}

/** The silhouette: dashes marching round the zone, and a faint line a step outside them. */
function drawTrace(ink: Ink, zone: Box, trace: NonNullable<MarkView['trace']>, hue: Hue): void {
  const end = 2 * (zone.w + zone.h) * clamp(trace.drawn, 0, 1);
  const march = Math.floor(trace.march);
  const halo = grown(zone, 2);
  const haloEnd = 2 * (halo.w + halo.h) * clamp(trace.drawn, 0, 1);
  for (let p = 0; p < haloEnd; p += 1) {
    const point = along(halo, p);
    inkMark(ink, point.x, point.y, { cover: 0.32 * trace.alpha, hue });
  }
  for (let p = 0; p < end; p += 1) {
    if ((p + march) % 6 >= 4) continue;
    const point = along(zone, p);
    inkMark(ink, point.x, point.y, { cover: trace.alpha, hue });
  }
}

const TAIL = 56;

function drawComet(ink: Ink, { zone, head, alpha }: NonNullable<MarkView['comet']>): void {
  const length = 2 * (zone.w + zone.h);
  for (let p = 0; p < length; p += 1) {
    const behind = (((head - p) % length) + length) % length;
    const tail = behind < TAIL ? 1 - behind / TAIL : 0;
    const point = along(zone, p);
    inkMark(ink, point.x, point.y, { cover: alpha * Math.max(0.1, tail * 0.95), hue: 'glacial' });
  }
}

/** The four corners of a shot round the zone, `open` pixels out from it. */
function drawCorners(ink: Ink, zone: Box, { open, alpha }: NonNullable<MarkView['corners']>): void {
  const arm = clamp(Math.round(Math.min(zone.w, zone.h) * 0.3), 3, 7);
  const paint: Paint = { cover: alpha, hue: 'polar' };
  const [x0, y0] = [Math.round(zone.x - 2 - open), Math.round(zone.y - 2 - open)];
  const [x1, y1] = [Math.round(zone.x + zone.w + 2 + open), Math.round(zone.y + zone.h + 2 + open)];
  for (const [x, y, sx, sy] of [
    [x0, y0, 1, 1],
    [x1, y0, -1, 1],
    [x0, y1, 1, -1],
    [x1, y1, -1, -1],
  ] as const) {
    inkBeam(ink, [x, y, x + sx * arm, y], paint);
    inkBeam(ink, [x, y, x, y + sy * arm], paint);
  }
}

const HEAD = 18;
/** The kind's mark is drawn at twice its size, each of its grains two by two. */
const MARK_SCALE = 2;

/** Where the pin's head is: over its point, raised by its lift. */
export function pinHead(pin: PinView): Box {
  const tip = Math.round(pin.at.y - pin.lift);
  return { x: Math.round(pin.at.x) - HEAD / 2, y: tip - HEAD - 5, w: HEAD, h: HEAD };
}

/** The kind's mark at twice its size, put over whatever the head holds. */
function drawKindMark(ink: Ink, rows: readonly string[], at: Point, paint: Paint): void {
  rows.forEach((row, dy) => {
    [...row].forEach((bit, dx) => {
      if (bit !== '1') return;
      for (const [ox, oy] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const) {
        inkSet(ink, at.x + dx * MARK_SCALE + ox, at.y + dy * MARK_SCALE + oy, paint);
      }
    });
  });
}

/**
 * The pin: a square head filled in its hue (Racing when critical) with the kind's mark in Polar,
 * its edge in Polar, and its stem down to the point.
 */
function drawPin(ink: Ink, pin: PinView, hue: Hue): void {
  if (pin.alpha <= 0.02) return;
  const head = pinHead(pin);
  const edge: Paint = { cover: pin.alpha, hue: 'polar' };
  const [x0, y0, x1, y1] = [head.x, head.y, head.x + HEAD - 1, head.y + HEAD - 1];
  inkSolid(ink, [x0, y0, HEAD - 1, HEAD - 1]);
  for (let y = y0 + 1; y < y1; y += 1) {
    for (let x = x0 + 1; x < x1; x += 1) inkMark(ink, x, y, { cover: 0.5 * pin.alpha, hue });
  }
  inkLine(ink, [x0 + 1, y0, x1 - 1, y0], edge);
  inkLine(ink, [x0 + 1, y1, x1 - 1, y1], edge);
  inkLine(ink, [x0, y0 + 1, x0, y1 - 1], edge);
  inkLine(ink, [x1, y0 + 1, x1, y1 - 1], edge);
  drawKindMark(ink, KIND_MARKS[pin.kind ?? 'none'], { x: x0 + 2, y: y0 + 2 }, edge);
  const middle = x0 + HEAD / 2;
  inkBeam(ink, [middle - 1, y1 + 1, middle - 1, Math.round(pin.at.y - pin.lift)], {
    cover: 0.85 * pin.alpha,
    hue: 'polar',
  });
}

function drawRing(ink: Ink, ring: RingView): void {
  if (ring.age < 0 || ring.age >= 1) return;
  const radius = 3 + smooth(ring.age) * ring.reach;
  const paint: Paint = { cover: (1 - ring.age) * 0.85, hue: ring.hue };
  const steps = Math.max(12, Math.ceil(radius * 7));
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2;
    inkMark(ink, ring.at.x + Math.cos(angle) * radius, ring.at.y + Math.sin(angle) * radius, paint);
  }
}

/** Grain rising from the pin to the sky while the report is sent. */
function drawStream(ink: Ink, from: Point, time: number): void {
  for (let k = 0; k < 10; k += 1) {
    const p = phaseOf(time * 1.1 + k / 10, 1);
    const y = from.y - p * Math.max(8, from.y);
    const x = from.x + Math.sin(k * 2.3 + time * 4) * 1.5;
    inkMark(ink, x, y, { cover: (1 - p) * 0.95, hue: 'glacial' });
    inkMark(ink, x, y + 1, { cover: (1 - p) * 0.5, hue: 'glacial' });
  }
}

const ORIGIN: Point = { x: 0, y: 0 };
const CHECK: Paint = { cover: 1, hue: 'polar' };

/** The point `distance` pixels along a path of straight runs. */
function alongPath(path: readonly Point[], distance: number): Point {
  let left = distance;
  for (let index = 1; index < path.length; index += 1) {
    const a = path[index - 1] ?? ORIGIN;
    const b = path[index] ?? ORIGIN;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= length || index === path.length - 1) {
      const t = length === 0 ? 0 : Math.min(1, left / length);
      return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
    }
    left -= length;
  }
  return path[0] ?? ORIGIN;
}

/** A check over the zone's middle, drawn as `progress` runs to 1, cut out of what is behind it. */
function drawCheck(ink: Ink, zone: Box, progress: number, alpha: number): void {
  const size = clamp(Math.min(zone.w, zone.h) * 0.7, 7, 14);
  const [cx, cy] = [zone.x + zone.w / 2, zone.y + zone.h / 2];
  const path = [
    { x: cx - size * 0.45, y: cy },
    { x: cx - size * 0.1, y: cy + size * 0.35 },
    { x: cx + size * 0.5, y: cy - size * 0.4 },
  ];
  const length = Math.hypot(size * 0.35, size * 0.35) + Math.hypot(size * 0.6, size * 0.75);
  const reach = smooth(progress) * length;
  for (let distance = 0; distance <= reach; distance += 0.5) {
    const point = alongPath(path, distance);
    const paint = { cover: CHECK.cover * alpha, hue: CHECK.hue };
    inkSolid(ink, [point.x - 1, point.y - 1, 2, 2]);
    inkMark(ink, point.x, point.y, paint);
    inkMark(ink, point.x + 1, point.y, paint);
  }
}

/** A line of Glacial grain climbing the obra once a report is saved. */
function drawScan(ink: Ink, { zone, p }: NonNullable<MarkView['scan']>): void {
  if (p <= 0 || p >= 1) return;
  const y = Math.round(lerp(zone.y + zone.h, zone.y, smooth(p)));
  const alpha = Math.sin(Math.PI * p);
  for (let x = zone.x; x <= zone.x + zone.w; x += 1) {
    inkMark(ink, x, y, { cover: 0.75 * alpha, hue: 'glacial' });
    if (x % 2 === 0) inkMark(ink, x, y + 1, { cover: 0.35 * alpha, hue: 'glacial' });
  }
}

const LIT: Paint = { cover: 1, hue: 'glacial' };

/** The floors' numbers at the tower's side, faint, and the axes' letters under it while asked. */
function drawLabels(ink: Ink, layout: BuildingLayout, labels: LabelView): void {
  const { levels, axes, left, ground } = layout;
  for (let floor = 1; floor <= FLOORS; floor += 1) {
    const text = String(floor);
    const middle = ((levels[floor] ?? 0) + (levels[floor - 1] ?? 0)) / 2;
    const paint: Paint =
      floor === labels.floor ? LIT : { cover: 0.2 + 0.45 * labels.show, hue: 'polar' };
    drawText(ink, text, { x: left - 6 - textWidth(text), y: Math.round(middle - 2) }, paint);
  }
  axes.forEach((x, axis) => {
    const lit = axis === labels.axis;
    if (!lit && labels.show <= 0.02) return;
    const paint: Paint = lit ? LIT : { cover: 0.55 * labels.show, hue: 'polar' };
    drawText(ink, axisLetter(axis), { x: x - 2, y: ground + 3 }, paint);
  });
}

/** Where the picture falls inside a print: in from its border, over a deeper foot. */
function pictureOf(outer: Box): Box {
  const foot = Math.round(outer.h * 0.18);
  return { x: outer.x + 2, y: outer.y + 2, w: outer.w - 4, h: outer.h - 4 - foot };
}

/** A print of a photo: its border and foot, and in it a grain copy of what the shot framed. */
function drawPrint(ink: Ink, building: Ink, { outer, framed, alpha }: PrintView): void {
  if (alpha <= 0.02 || outer.w < 6) return;
  const picture = pictureOf(outer);
  const border: Paint = { cover: 0.88 * alpha, hue: 'polar' };
  const foot = picture.y + picture.h + 1;
  inkSolid(ink, [outer.x, outer.y, outer.w, outer.h]);
  inkBox(ink, [outer.x, outer.y, outer.w, 0], border);
  inkBox(ink, [outer.x, outer.y, 0, outer.h], border);
  inkBox(ink, [outer.x + outer.w, outer.y, 0, outer.h], border);
  inkBox(ink, [outer.x, foot, outer.w, outer.y + outer.h - foot], border);
  for (let y = 0; y < picture.h; y += 1) {
    for (let x = 0; x < picture.w; x += 1) {
      const seen = inkAt(
        building,
        framed.x + (x / picture.w) * framed.w,
        framed.y + (y / picture.h) * framed.h,
      );
      if (seen)
        inkMark(ink, picture.x + x, picture.y + y, { cover: seen.cover * alpha, hue: seen.hue });
    }
  }
}

/** What the report points at: the floors and axes, the outline, the comet, the pin and its rings. */
function drawPointing(ink: Ink, layout: BuildingLayout, view: MarkView): void {
  drawLabels(ink, layout, view.labels);
  if (view.comet) drawComet(ink, view.comet);
  if (view.zone && view.trace) drawTrace(ink, view.zone, view.trace, view.hue);
  for (const ring of view.rings) drawRing(ink, ring);
  if (view.pin) drawPin(ink, view.pin, view.hue);
}

/** While the report is sent, grain rising from the pin's head. */
function drawSending(ink: Ink, pin: PinView | null, sending: boolean, time: number): void {
  if (!pin || !sending) return;
  const head = pinHead(pin);
  drawStream(ink, { x: head.x + HEAD / 2, y: head.y - 1 }, time);
}

/** What happens to the report: shots, sending, the seal. */
function drawHappening(ink: Ink, building: Ink, view: MarkView, time: number): void {
  const { zone } = view;
  if (zone && view.corners) drawCorners(ink, zone, view.corners);
  drawSending(ink, view.pin, view.stream !== null, time);
  if (zone && view.check > 0) drawCheck(ink, zone, view.check, view.trace?.alpha ?? 1);
  if (view.scan) drawScan(ink, view.scan);
  for (const print of view.prints) drawPrint(ink, building, print);
}

/** Everything a view shows, into `ink`, over the obra drawn in `building`. */
export function drawMarks(
  ink: Ink,
  building: Ink,
  { layout, view, time }: { layout: BuildingLayout; view: MarkView; time: number },
): void {
  if (view.depth) drawDepth(ink, layout, view.depth);
  drawPointing(ink, layout, view);
  drawHappening(ink, building, view, time);
}
