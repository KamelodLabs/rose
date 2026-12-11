import { clamp, hash, lerp, phaseOf, smooth, type Hue } from '@/shared/lib/grain-ink';
import { ISSUE_KINDS, type IssueKind, type IssuePriority } from '../model/issue';
import { FLOORS, type Box, type BuildingLayout, type Point } from './grain-building';
import {
  aimSeconds,
  goingOut,
  shooting,
  touring,
  wholeView,
  type Aim,
  type Camera,
} from './grain-camera';
import type { DepthView } from './grain-depth';
import type { LabelView, MarkView, PinView, PrintView, RingView } from './grain-mark';
import { pointsAtPart, readPlace, wholeZone, zoneOf, type Target } from './grain-place';
import { axisLetter } from './grain-type';

/**
 * What Evidencia's scene shows of a report over its obra, moment by moment (grain-mark.ts draws
 * it). The marks follow what the report says: `Dónde` traces the silhouette of its floor, axis or
 * bay (the obra's own while it names none) and the rest of the obra steps back; the pin stands over
 * it with the kind's mark; a high priority pulses in Glacial and a critical one turns it all Racing
 * and pulses faster. The first photo draws the obra's depth (grain-depth.ts), which it keeps while
 * the report is open; in the report each photo takes the camera near what it frames, there it
 * flashes and closes a shot's corners, and its print flies down to the report as the camera goes
 * back out (grain-camera.ts). Sending makes grain rise from the pin and takes the camera near the
 * obra section by section; saved, the camera goes back out, the pin lands, a ring goes out, a
 * check is drawn, a scan climbs the obra and the depth fades. While nothing is said, a run of
 * grain goes round the obra, looking.
 * The empty page plays the same marks from a script (`StoryDirector`), a report from start to end
 * every nine seconds, with the camera held on the whole scene.
 */

export type SceneMode = 'story' | 'capture';
/** Where the report is: being written, being sent, or saved while its seal plays. */
export type ScenePhase = 'writing' | 'sending' | 'sealed';

/** What the report being written says, as the scene reads it. */
export type ReportDraft = {
  place: string;
  kind: IssueKind | null;
  priority: IssuePriority;
  /** Whether `Dónde` has the focus: the obra shows its floors and axes. */
  aiming: boolean;
};

export const BLANK_DRAFT: ReportDraft = {
  place: '',
  kind: null,
  priority: 'normal',
  aiming: false,
};

/** How long a saved report's seal plays before the report closes, in milliseconds. */
export const SEAL_MS = 1400;
/**
 * How long a report shows as sent at the least, in milliseconds: the camera's tour of the obra's
 * three sections (grain-camera.ts). A report saved sooner holds its seal until the tour is done.
 */
export const SENDING_MS = 1500;

/** How long the obra's depth takes to draw, in seconds. */
const DEPTH_BUILD = 0.8;
/** Once the report is saved or sent back, how long its depth stays, then fades. */
const DEPTH_STAYS = 0.75;
const DEPTH_FADES = 0.45;

const EASE = 9;
const COMET_SPEED = 150;
const MARCH_SPEED = 9;

type Shot = { since: number; count: number; framed: Box };

/** Where the camera went last, from where it was then: near a shot, round the obra, back out. */
type Move =
  | { kind: 'shot'; since: number; from: Camera; aim: Aim }
  | { kind: 'tour' | 'out'; since: number; from: Camera };

function approach(from: Box, to: Box, k: number): Box {
  return {
    x: lerp(from.x, to.x, k),
    y: lerp(from.y, to.y, k),
    w: lerp(from.w, to.w, k),
    h: lerp(from.h, to.h, k),
  };
}

function centerOf(box: Box): Point {
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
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

/** What a photo frames: a bay and a bit round the middle of what the report points at. */
export function framedIn(layout: BuildingLayout, zone: Box): Box {
  const w = Math.round(layout.bay * 1.6);
  const h = Math.round(layout.floor * 1.25);
  const center = centerOf(zone);
  return {
    x: Math.round(clamp(center.x - w / 2, 0, layout.columns - w)),
    y: Math.round(clamp(center.y - h / 2, 0, layout.ground - h)),
    w,
    h,
  };
}

/** The box of a print whose picture is `framed`: its border round it and its foot under it. */
export function printAround(framed: Box): Box {
  return { x: framed.x - 2, y: framed.y - 2, w: framed.w + 4, h: Math.round((framed.h + 4) / 0.8) };
}

/** A print on its way from `from` to `to`, `p` (0 to 1) of the way, along an arc `arc` high. */
export function flightBox(from: Box, to: Box, p: number, arc = 14): Box {
  const e = easeInOut(p);
  return {
    x: Math.round(lerp(from.x, to.x, e)),
    y: Math.round(lerp(from.y, to.y, e) - Math.sin(Math.PI * e) * arc),
    w: Math.round(lerp(from.w, to.w, e)),
    h: Math.round(lerp(from.h, to.h, e)),
  };
}

/** A shot's prints, at most three, flying one after another down out of the scene. */
function printsOf(shot: Shot, layout: BuildingLayout, age: number): PrintView[] {
  const from = printAround(shot.framed);
  return Array.from({ length: Math.min(3, shot.count) }, (_, index) => {
    const p = (age - 0.15 - index * 0.12) / 0.75;
    const to = { x: 10 + index * 12, y: layout.rows + 6, w: from.w, h: from.h };
    return {
      outer: flightBox(from, to, p),
      framed: shot.framed,
      alpha: 1 - smooth((p - 0.55) / 0.45),
      p,
    };
  })
    .filter((print) => print.p >= 0 && print.p <= 1)
    .map(({ outer, framed, alpha }) => ({ outer, framed, alpha }));
}

/** Each photo's flash over the zone and the corners of its shot closing, then its prints. */
export function shotsAt(layout: BuildingLayout, shots: readonly Shot[], time: number) {
  let flash = 0;
  let corners: MarkView['corners'] = null;
  const prints: PrintView[] = [];
  for (const shot of shots) {
    const age = time - shot.since;
    if (age < 0) continue;
    if (age < 0.3) flash = Math.max(flash, (1 - age / 0.3) ** 2);
    if (age < 0.6) {
      corners = { open: 6 * (1 - backOut(age / 0.22)), alpha: 1 - smooth((age - 0.35) / 0.25) };
    }
    prints.push(...printsOf(shot, layout, age));
  }
  return { flash, corners, prints };
}

/** The seal, `age` seconds after the report was saved: a ring, the check, the scan. */
function sealOf(layout: BuildingLayout, zone: Box | null, age: number | null) {
  if (age === null || !zone) return { rings: [], check: 0, scan: null };
  const ring: RingView = { at: centerOf(zone), age: (age - 0.12) / 0.6, reach: 22, hue: 'glacial' };
  return {
    rings: [ring],
    check: clamp((age - 0.2) / 0.45, 0, 1),
    scan: { zone: wholeZone(layout), p: (age - 0.45) / 0.8 },
  };
}

/** The priority's pulse round what is reported: Racing and quick when critical, Glacial when high. */
function pulseOf(at: Point, priority: IssuePriority, time: number): RingView[] {
  if (priority === 'critical') return [{ at, age: phaseOf(time, 1.1), reach: 14, hue: 'racing' }];
  if (priority === 'high') return [{ at, age: phaseOf(time, 2.2), reach: 10, hue: 'glacial' }];
  return [];
}

/**
 * The marks of one report, eased towards what it says: in the report it follows the form, on the
 * empty page the story's script. `near` says whether the camera goes near: in the report.
 */
export class ReportMarks {
  private draft: ReportDraft = BLANK_DRAFT;
  private target: Target | null = null;
  private phase: ScenePhase = 'writing';
  private phaseSince = 0;
  /** When the obra began to draw its depth: at its first photo, or as the report was sent. */
  private depthSince: number | null = null;
  private move: Move | null = null;
  private shots: Shot[] = [];
  private zone: Box | null = null;
  private alpha = 0;
  private drawn = 0;
  private focus = 0;
  private pinIn = 0;
  private show = 0;

  constructor(
    private layout: BuildingLayout,
    private readonly near = true,
  ) {}

  relayout(layout: BuildingLayout): void {
    this.layout = layout;
    this.zone = this.goal();
    this.shots = [];
    this.move = null;
  }

  setDraft(draft: ReportDraft): void {
    this.draft = draft;
    this.target = readPlace(draft.place);
  }

  /** Sent, the camera tours the obra; back from sending it goes out; a new report starts flat. */
  setPhase(phase: ScenePhase, time: number): void {
    if (phase === this.phase) return;
    if (phase === 'sending') {
      this.depthSince ??= time;
      this.move = { kind: 'tour', since: time, from: this.camera(time) };
    } else if (this.phase === 'sending') {
      this.move = { kind: 'out', since: time, from: this.camera(time) };
    } else if (this.phase === 'sealed') {
      this.depthSince = null;
    }
    this.phase = phase;
    this.phaseSince = time;
  }

  /** Photos added: the first draws the depth; near, the shot fires once the camera is there. */
  shoot(count: number, time: number): void {
    const framed = framedIn(this.layout, this.goal() ?? wholeZone(this.layout));
    const aim: Aim = { framed, first: this.depthSince === null };
    this.depthSince ??= time;
    if (this.near) this.move = { kind: 'shot', since: time, from: this.camera(time), aim };
    const since = this.near ? time + aimSeconds(aim.first) : time;
    this.shots = [...this.shots.filter((shot) => time - shot.since < 2), { since, count, framed }];
  }

  /** Where the report points: its place, or the whole obra once its kind says it reports. */
  private goal(): Box | null {
    if (this.target) return zoneOf(this.layout, this.target);
    return this.draft.kind ? wholeZone(this.layout) : null;
  }

  /** Eases the marks `elapsed` seconds on towards what the report says; all the way if infinite. */
  step(elapsed: number): void {
    const goal = this.goal();
    const k = 1 - Math.exp(-elapsed * EASE);
    const toward = (now: number, to: number) => now + (to - now) * k;
    this.moveZone(goal, k);
    this.alpha = toward(this.alpha, goal ? 1 : 0);
    this.drawn = goal ? Math.min(1, this.drawn + elapsed / 0.55) : this.drawn;
    this.focus = toward(this.focus, pointsAtPart(this.layout, this.target) ? 1 : 0);
    this.pinIn = toward(this.pinIn, goal ? 1 : 0);
    this.show = toward(this.show, this.draft.aiming ? 1 : 0);
  }

  /** The zone narrows from the whole obra to what is named, moves on, or goes once faded. */
  private moveZone(goal: Box | null, k: number): void {
    if (goal) {
      const from = this.zone && this.alpha > 0.05 ? this.zone : wholeZone(this.layout);
      this.zone = approach(from, goal, k);
    } else if (this.alpha < 0.02) {
      this.zone = null;
      this.drawn = 0;
    }
  }

  private pinView(zone: Box, time: number, sealAge: number | null): PinView {
    const land = sealAge === null ? 0 : smooth(sealAge / 0.22);
    const hover = 16 * (1 - this.pinIn) + 4 + Math.sin(time * 3) * 1.2;
    return {
      at: { x: zone.x + zone.w / 2, y: zone.y },
      lift: hover * (1 - land),
      kind: this.draft.kind,
      alpha: this.pinIn * this.alpha,
    };
  }

  private labels(): LabelView {
    const floor = this.target?.floor ?? null;
    return {
      floor: floor === null ? null : clamp(floor, 1, FLOORS),
      axis: this.target?.axis ?? null,
      show: this.show,
    };
  }

  /** What is pointed at and how: the zone, its outline, the comet while there is none, the pin. */
  private pointing(time: number, sealAge: number | null) {
    const zone = this.zone && this.alpha > 0.02 ? this.zone : null;
    const sealed = sealAge !== null;
    return {
      zone,
      focus: this.focus * this.alpha,
      trace: zone
        ? { drawn: this.drawn, march: sealed ? 0 : time * MARCH_SPEED, alpha: this.alpha }
        : null,
      comet:
        this.alpha < 0.98
          ? { zone: wholeZone(this.layout), head: time * COMET_SPEED, alpha: 1 - this.alpha }
          : null,
      pin: zone ? this.pinView(zone, time, sealAge) : null,
      rings: zone && !sealed ? pulseOf(centerOf(zone), this.draft.priority, time) : [],
    };
  }

  /** The obra's depth: drawn from its first photo, or as it is sent; faded once it is saved. */
  private depth(time: number): DepthView | null {
    if (this.depthSince === null) return null;
    const since = this.phase === 'sealed' ? time - this.phaseSince : 0;
    const alpha = 1 - smooth((since - DEPTH_STAYS) / DEPTH_FADES);
    return alpha > 0.01 ? { build: (time - this.depthSince) / DEPTH_BUILD, alpha } : null;
  }

  /** Where the scene looks: whole, but near a shot, round the obra while sent, then going out. */
  private camera(time: number): Camera {
    const { move, layout } = this;
    if (!this.near || !move) return wholeView(layout);
    const age = time - move.since;
    if (move.kind === 'shot') return shooting(layout, move.aim, age, move.from);
    if (move.kind === 'tour') return touring(layout, this.goal(), age, move.from);
    return goingOut(layout, move.from, age);
  }

  view(time: number): MarkView {
    const sealAge = this.phase === 'sealed' ? time - this.phaseSince : null;
    const pointing = this.pointing(time, sealAge);
    const seal = sealOf(this.layout, pointing.zone, sealAge);
    const shots = shotsAt(this.layout, this.shots, time);
    const hue: Hue = this.draft.priority === 'critical' ? 'racing' : 'glacial';
    return {
      ...pointing,
      hue,
      rings: [...pointing.rings, ...seal.rings],
      flash: shots.flash,
      corners: shots.corners,
      stream: this.phase === 'sending' ? time - this.phaseSince : null,
      depth: this.depth(time),
      camera: this.camera(time),
      check: seal.check,
      scan: seal.scan,
      labels: this.labels(),
      prints: shots.prints,
    };
  }
}

/** A moment of the story's script: what the report says or does then, in seconds of the round. */
type Cue = { at: number; draft?: ReportDraft; phase?: ScenePhase; shoot?: number };

export const STORY_ROUND = 9;
/** Into a round, when the story's report has been saved and its seal has played. */
export const STORY_SEALED = 6.4;

/** Round `round` of the story: a floor, then an axis on it, a kind, a photo, sent and saved. */
export function storyCues(layout: BuildingLayout, round: number, seed: number): Cue[] {
  const floor = 2 + Math.floor(hash(seed, round * 3 + 1) * (FLOORS - 2));
  const axes = Math.max(1, layout.axes.length - 2);
  const axis = axisLetter(1 + Math.floor(hash(seed + 5, round * 3 + 2) * axes));
  const kind = ISSUE_KINDS[Math.floor(hash(seed + 9, round) * ISSUE_KINDS.length)] ?? 'quality';
  const priority: IssuePriority = hash(seed + 13, round) < 0.34 ? 'critical' : 'high';
  return [
    { at: 0, draft: BLANK_DRAFT, phase: 'writing' },
    { at: 1.4, draft: { place: `Nivel ${floor}`, kind: null, priority, aiming: true } },
    { at: 2.4, draft: { place: `Nivel ${floor}, eje ${axis}`, kind, priority, aiming: false } },
    { at: 3, shoot: 1 },
    { at: 3.4, phase: 'sending' },
    { at: 5, phase: 'sealed' },
    { at: 6.9, draft: BLANK_DRAFT, phase: 'writing' },
  ];
}

function play(marks: ReportMarks, cue: Cue, time: number): void {
  if (cue.draft) marks.setDraft(cue.draft);
  if (cue.phase) marks.setPhase(cue.phase, time);
  if (cue.shoot) marks.shoot(cue.shoot, time);
}

/** Plays the story's script on a report's marks as time goes by, a round every nine seconds. */
export class StoryDirector {
  private round = -1;
  private next = 0;
  private cues: Cue[] = [];

  constructor(private readonly seed: number) {}

  play(marks: ReportMarks, layout: BuildingLayout, time: number): void {
    const round = Math.floor(time / STORY_ROUND);
    if (round !== this.round) {
      this.round = round;
      this.next = 0;
      this.cues = storyCues(layout, round, this.seed);
    }
    const start = round * STORY_ROUND;
    for (
      let cue = this.cues[this.next];
      cue && cue.at <= time - start;
      cue = this.cues[this.next]
    ) {
      play(marks, cue, start + cue.at);
      this.next += 1;
    }
  }
}
