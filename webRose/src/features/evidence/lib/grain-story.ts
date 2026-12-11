import { clamp, hash, lerp, smooth } from '@/shared/lib/grain-ink';
import { crackPath, finderBox, type Shot } from './grain-finder';
import type { Box, ObraLayout, Point, Spot } from './grain-obra';

/**
 * What Evidencia's scene shows at a moment (grain-evidence.ts draws it). In the `story`, the empty
 * page's, the viewfinder roams the half-built obra, heads for a crack that opens in Racing, closes
 * its corners on it, sharpens and shoots; the print flies to the roll and lands with its hour typed
 * under it, the welder's sparks mend the crack, and the print gets its check: an incidencia from
 * the moment it is seen to the moment it is closed, a round every 9.2 seconds. In `capture`, the
 * report's, the viewfinder finds the crack and waits on it for the photos.
 */

export type SceneMode = 'story' | 'capture';

/** The beats of a round, in seconds from its start. */
export const BEATS = {
  search: 2.4,
  approach: 3.2,
  lock: 3.55,
  focus: 4.15,
  flash: 4.45,
  flight: 5.35,
  land: 5.6,
  mend: 6.9,
  check: 7.3,
  round: 9.2,
} as const;

export type FinderView = { center: Point; open: number; blur: number; cross: number };

export type CrackView = {
  at: Point;
  points: Point[];
  cover: number;
  /** 0 to 1, how much of it is mended. */
  mend: number;
  /** Seconds into the mending, while the sparks fly. */
  sparks: number | null;
};

export type PrintView = {
  outer: Box;
  shot: Shot;
  alpha: number;
  check: number;
  stamp: { text: string; shown: number } | null;
};

export type Frame = {
  finder: FinderView;
  crack: CrackView | null;
  flash: number;
  prints: PrintView[];
};

const OPEN = 5;
const BLUR = 1.6;

function mix(a: Point, b: Point, t: number): Point {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

/** Ease out with a slight overshoot, so the corners land with weight. */
function backOut(t: number): number {
  const x = clamp(t, 0, 1) - 1;
  return 1 + 2.7 * x ** 3 + 1.7 * x ** 2;
}

function easeInOut(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/** The crack of round `round`: the obra's spots taken in a shuffled order, none twice in a row. */
export function spotAt(layout: ObraLayout, round: number, seed: number): Spot | null {
  const count = layout.spots.length;
  if (count === 0) return null;
  return layout.spots[(Math.floor(hash(seed, 3) * count) + round * 7) % count] ?? null;
}

/** Where the viewfinder roams while it searches: slow loops over the obra's middle floors. */
export function roam(layout: ObraLayout, time: number): Point {
  const middle = ((layout.levels[1] ?? 0) + (layout.levels[5] ?? 0)) / 2;
  const reach = (layout.right - layout.left) * 0.36;
  return {
    x: (layout.left + layout.right) / 2 + reach * Math.sin(time * 0.83 + 1.3),
    y: middle + layout.floor * 1.5 * Math.sin(time * 1.21),
  };
}

/** The viewfinder's centre `u` seconds into a round: from where it was, roaming, to the crack. */
function centerAt(layout: ObraLayout, time: number, u: number, route: [Point, Point]): Point {
  const [from, to] = route;
  const roaming = roam(layout, time);
  if (u < 0.9) return mix(from, roaming, smooth(u / 0.9));
  if (u < BEATS.search) return roaming;
  if (u < BEATS.approach) {
    return mix(roaming, to, smooth((u - BEATS.search) / (BEATS.approach - BEATS.search)));
  }
  return to;
}

function finderAt(layout: ObraLayout, time: number, u: number, route: [Point, Point]): FinderView {
  const lock = (u - BEATS.approach) / (BEATS.lock - BEATS.approach);
  const focus = (u - BEATS.lock) / (BEATS.focus - BEATS.lock);
  return {
    center: centerAt(layout, time, u, route),
    open: u < BEATS.approach ? OPEN : OPEN * (1 - backOut(lock)),
    blur: u < BEATS.lock ? BLUR : BLUR * (1 - smooth(focus)),
    cross: smooth((u - BEATS.lock) / 0.3),
  };
}

/** A crack, faint while the viewfinder searches and pulsing once it is found. */
function crackAt(spot: Spot, u: number, time: number): CrackView {
  return {
    at: spot,
    points: crackPath(spot),
    cover: u < BEATS.lock ? 0.45 : 0.85 + 0.15 * Math.sin(time * 5),
    mend: 0,
    sparks: null,
  };
}

/** The box of a print whose picture is `framed`: its border round it and its foot under it. */
export function printAround(framed: Box): Box {
  return {
    x: framed.x - 2,
    y: framed.y - 2,
    w: framed.w + 4,
    h: Math.round((framed.h + 4) / 0.8),
  };
}

/** A print on its way from `from` to `to`, `p` (0 to 1) of the way, along an arc `arc` high. */
export function flightBox(from: Box, to: Box, p: number, arc = 18): Box {
  const e = easeInOut(p);
  return {
    x: Math.round(lerp(from.x, to.x, e)),
    y: Math.round(lerp(from.y, to.y, e) - Math.sin(Math.PI * e) * arc),
    w: Math.round(lerp(from.w, to.w, e)),
    h: Math.round(lerp(from.h, to.h, e)),
  };
}

type Now = { round: number; u: number; seed: number };
type StampOf = (round: number) => string;

function shotOf(layout: ObraLayout, round: number, seed: number): Shot | null {
  const spot = spotAt(layout, round, seed);
  return spot ? { framed: finderBox(spot, layout.finder), crack: crackPath(spot) } : null;
}

/** The latest round whose print has landed in `slot`, or a negative one if none has yet. */
function landedIn(slot: number, count: number, now: Now): number {
  const last = now.round - ((((now.round - slot) % count) + count) % count);
  return last < now.round || now.u >= BEATS.flight ? last : last - count;
}

/** A print in its slot: which round took it, and whether the print in the air is replacing it. */
type Landed = { round: number; shot: Shot; replaced: boolean };

/** The print of a round in its slot: the hour typed under it, its check drawn once closed. */
function printIn(slot: Box, landed: Landed, now: Now, stampOf: StampOf): PrintView {
  const current = landed.round === now.round;
  const landing = current && now.u < BEATS.land;
  const bounce = (now.u - BEATS.flight) / (BEATS.land - BEATS.flight);
  const leaving = (now.u - BEATS.flash) / (BEATS.flight - BEATS.flash);
  return {
    outer: { ...slot, y: slot.y - (landing ? Math.round(Math.sin(Math.PI * bounce) * 2) : 0) },
    shot: landed.shot,
    alpha: landed.replaced ? 1 - smooth(leaving) : 1,
    check: current ? clamp((now.u - BEATS.mend) / (BEATS.check - BEATS.mend), 0, 1) : 1,
    stamp: {
      text: stampOf(landed.round),
      shown: current ? clamp(Math.floor((now.u - BEATS.land) / 0.07) + 1, 0, 5) : 5,
    },
  };
}

/** The print of this round in the air, from the viewfinder to its slot, while it flies. */
function printInFlight(layout: ObraLayout, now: Now): PrintView | null {
  const shot = shotOf(layout, now.round, now.seed);
  const slot = layout.slots[now.round % layout.slots.length];
  if (!shot || !slot || now.u < BEATS.flash || now.u >= BEATS.flight) return null;
  const p = (now.u - BEATS.flash) / (BEATS.flight - BEATS.flash);
  return {
    outer: flightBox(printAround(shot.framed), slot, p),
    shot,
    alpha: 1,
    check: 0,
    stamp: null,
  };
}

/** The roll: in each slot the latest print that landed there, then the print in the air. */
function rollAt(layout: ObraLayout, now: Now, stampOf: StampOf): PrintView[] {
  const count = layout.slots.length;
  if (count === 0) return [];
  const flying = printInFlight(layout, now);
  const prints = layout.slots.flatMap((slot, index) => {
    const round = landedIn(index, count, now);
    const shot = round >= 0 ? shotOf(layout, round, now.seed) : null;
    if (!shot) return [];
    const replaced = flying !== null && now.round % count === index && round !== now.round;
    return [printIn(slot, { round, shot, replaced }, now, stampOf)];
  });
  return flying ? [...prints, flying] : prints;
}

/** The welder at the crack once the print has landed: sparks, and the crack filling in. */
function mending(crack: CrackView, u: number): CrackView {
  if (u < BEATS.land) return crack;
  return {
    ...crack,
    mend: smooth((u - BEATS.land) / (BEATS.mend - BEATS.land)),
    sparks: u - BEATS.land,
  };
}

/** The story at `time` seconds from its start; `stampOf` gives the hour of each round's print. */
export function storyFrame(
  layout: ObraLayout,
  time: number,
  seed: number,
  stampOf: StampOf,
): Frame {
  const round = Math.floor(time / BEATS.round);
  const u = time - round * BEATS.round;
  const spot = spotAt(layout, round, seed);
  const center = roam(layout, time);
  if (!spot)
    return {
      finder: { center, open: OPEN, blur: BLUR, cross: 0 },
      crack: null,
      flash: 0,
      prints: [],
    };
  const before = round > 0 ? spotAt(layout, round - 1, seed) : null;
  const finder = finderAt(layout, time, u, [before ?? roam(layout, time - u), spot]);
  // After the check the corners open again and the picture blurs, ready for the next round.
  const reopen = u > BEATS.check ? smooth((u - BEATS.check) / (BEATS.round - BEATS.check)) : 0;
  const flashing = u >= BEATS.focus && u < BEATS.flash;
  return {
    finder: {
      ...finder,
      open: Math.max(finder.open, OPEN * reopen),
      blur: Math.max(finder.blur, BLUR * reopen),
      cross: finder.cross * (1 - reopen),
    },
    crack: u < BEATS.mend ? mending(crackAt(spot, u, time), u) : null,
    flash: flashing ? (1 - (u - BEATS.focus) / (BEATS.flash - BEATS.focus)) ** 2 : 0,
    prints: rollAt(layout, { round, u, seed }, stampOf),
  };
}

/**
 * The report's scene at `time` seconds from its start: the viewfinder comes from `from`, roams,
 * finds the crack, closes on it and waits there, its corners breathing, for the photos.
 */
export function captureFrame(layout: ObraLayout, time: number, seed: number, from: Point): Frame {
  const spot = spotAt(layout, 0, seed);
  const center = roam(layout, time);
  if (!spot)
    return {
      finder: { center, open: OPEN, blur: BLUR, cross: 0 },
      crack: null,
      flash: 0,
      prints: [],
    };
  const finder = finderAt(layout, time, time, [from, spot]);
  const waiting = time > BEATS.focus ? (1 - Math.cos((time - BEATS.focus) * 2.2)) * 0.4 : 0;
  return {
    finder: { ...finder, open: finder.open + waiting },
    crack: crackAt(spot, time, time),
    flash: 0,
    prints: [],
  };
}

/** Photos the report took: when, what the viewfinder framed, and how many. */
export type ShotRecord = { since: number; shot: Shot; count: number };

/**
 * The flash of each shot and its prints, at most three, flying down out of the scene to the
 * report's roll under it, one after another.
 */
export function shotsAt(
  layout: ObraLayout,
  shots: readonly ShotRecord[],
  time: number,
): { flash: number; prints: PrintView[] } {
  let flash = 0;
  const prints: PrintView[] = [];
  for (const record of shots) {
    const age = time - record.since;
    if (age >= 0 && age < 0.3) flash = Math.max(flash, (1 - age / 0.3) ** 2);
    const from = printAround(record.shot.framed);
    for (let index = 0; index < Math.min(3, record.count); index += 1) {
      const p = (age - 0.15 - index * 0.12) / 0.75;
      if (p < 0 || p > 1) continue;
      const to = { x: from.x + (index - 1) * 12, y: layout.rows + 6, w: from.w, h: from.h };
      const alpha = 1 - smooth((p - 0.55) / 0.45);
      prints.push({
        outer: flightBox(from, to, p, 10),
        shot: record.shot,
        alpha,
        check: 0,
        stamp: null,
      });
    }
  }
  return { flash, prints };
}

/** The story at rest under reduced motion: the viewfinder closed on a crack, two prints taken. */
export function stillStory(layout: ObraLayout, seed: number, stampOf: StampOf): Frame {
  const frame = storyFrame(layout, BEATS.round + BEATS.focus + 0.01, seed, stampOf);
  return { ...frame, flash: 0, finder: { ...frame.finder, open: 0, blur: 0, cross: 1 } };
}
