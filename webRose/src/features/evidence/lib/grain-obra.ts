import { craneAt, drawCraneFrame, drawTackle, type Crane } from '@/shared/lib/grain-crane';
import {
  blink,
  clamp,
  hash,
  inkBeam,
  inkBox,
  inkLight,
  inkLine,
  inkOf,
  lerp,
  type Ink,
  type Paint,
} from '@/shared/lib/grain-ink';

/**
 * The obra of Evidencia's scene (grain-evidence.ts), half built: a frame of six floors in Glacial
 * grain whose two lower floors are closed in behind glass, a third being walled in block, two bare
 * floors above, and a top floor whose slab is still on its formwork and props, with rebar standing
 * out of its columns; beside it a tower crane (shared/lib/grain-crane.ts) hoists a beam. Cracks
 * open on its columns and slabs for the viewfinder to find.
 */

export type Point = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

/** Where a crack can open: the face of a column or the edge of a slab. */
export type Spot = Point & { along: 'column' | 'slab'; seed: number };

/** A print's place on the roll: its outer box (grain-finder.ts puts the picture inside). */
export type Slot = Box;

export type ObraLayout = {
  columns: number;
  rows: number;
  ground: number;
  floor: number;
  left: number;
  right: number;
  /** The columns' axes, left to right. */
  axes: number[];
  /** The slabs' levels from the ground up: `levels[0]` is the ground, `levels[6]` the top slab. */
  levels: number[];
  /** Where the top slab's concrete ends; past it, only formwork. */
  poured: number;
  crane: Crane | null;
  /** The viewfinder's size, a photo's proportions. */
  finder: { w: number; h: number };
  /** The prints laid along the right of the scene, left to right. */
  slots: Slot[];
  spots: Spot[];
};

const FLOORS = 6;
const BAYS = 5;
const MARGIN = 16;
const PRINT_GAP = 8;

/** A print's size for a floor's height: a border, and a deeper foot under the picture. */
function printSize(floor: number): { w: number; h: number } {
  const w = Math.round(clamp(floor * 1.55, 26, 36));
  return { w, h: Math.round(w * 0.92) };
}

function slotsOf(columns: number, ground: number, roll: number, floor: number): Slot[] {
  const size = printSize(floor);
  const count = Math.max(0, Math.floor((roll - PRINT_GAP) / (size.w + PRINT_GAP)));
  const start = columns - MARGIN - count * (size.w + PRINT_GAP) + PRINT_GAP;
  const y = ground - size.h - 12;
  return Array.from({ length: count }, (_, index) => {
    return { x: start + index * (size.w + PRINT_GAP), y, ...size };
  });
}

/** Where cracks may open: mid-height on the inner columns and mid-bay on the slabs, floors 2–5. */
function spotsOf(axes: number[], levels: number[], floor: number): Spot[] {
  const spots: Spot[] = [];
  for (let level = 2; level <= 5; level += 1) {
    const y = levels[level] ?? 0;
    axes.slice(1, -1).forEach((x, index) => {
      spots.push({
        x: x + 1,
        y: Math.round(y + floor * 0.5),
        along: 'column',
        seed: level * 7 + index,
      });
    });
    axes.slice(0, -1).forEach((x, index) => {
      const next = axes[index + 1] ?? x;
      spots.push({
        x: Math.round((x + next) / 2),
        y: y + 1,
        along: 'slab',
        seed: level * 11 + index,
      });
    });
  }
  return spots;
}

/**
 * The scene laid out on `columns` x `rows` CSS pixels, keeping `roll` pixels on the right for the
 * prints. The crane stands right of the frame where it fits; on a narrow scene the frame is alone.
 */
export function obraLayout(columns: number, rows: number, roll: number): ObraLayout {
  const ground = rows - 16;
  const floor = Math.round(clamp((ground - 46) / 7, 12, 24));
  const room = columns - roll - MARGIN * 2;
  const width = Math.round(clamp(room * 0.52, 120, 340));
  const left = Math.round(MARGIN + Math.max(0, (room - width - 96) * 0.35));
  const right = left + width;
  const axes = Array.from({ length: BAYS + 1 }, (_, index) =>
    Math.round(lerp(left, right, index / BAYS)),
  );
  const levels = Array.from({ length: FLOORS + 1 }, (_, level) => ground - level * floor);
  const top = levels[FLOORS] ?? 0;
  const mast = right + 36;
  const behind = columns - roll - MARGIN - mast;
  const crane = behind >= 54 ? craneAt(mast, top - 24, left + width * 0.14, behind) : null;
  const finderWidth = Math.round(clamp(floor * 2.2, 32, 54));
  return {
    columns,
    rows,
    ground,
    floor,
    left,
    right,
    axes,
    levels,
    poured: Math.round(lerp(left, right, 0.58)),
    crane,
    finder: { w: finderWidth, h: Math.round(finderWidth * 0.75) },
    slots: slotsOf(columns, ground, roll, floor),
    spots: spotsOf(axes, levels, floor),
  };
}

const STRUCTURE: Paint = { cover: 0.95, hue: 'glacial' };
const GLASS: Paint = { cover: 0.3, hue: 'glacial' };
const MULLION: Paint = { cover: 0.6, hue: 'glacial' };
const BLOCK: Paint = { cover: 0.62, hue: 'glacial' };
const LIT: Paint = { cover: 0.8, hue: 'polar' };
const REBAR: Paint = { cover: 0.72, hue: 'polar' };
const FORM: Paint = { cover: 0.55, hue: 'polar' };
const PROP: Paint = { cover: 0.36, hue: 'polar' };
const GROUND: Paint = { cover: 0.55, hue: 'polar' };
const DUST: Paint = { cover: 0.12, hue: 'glacial' };

/** The two lower floors behind glass, a mullion at mid-bay and a few windows lit in Polar. */
function drawClosed(ink: Ink, layout: ObraLayout): void {
  const { axes, levels } = layout;
  for (let level = 0; level < 2; level += 1) {
    const bottom = levels[level] ?? 0;
    const top = (levels[level + 1] ?? 0) + 2;
    axes.slice(0, -1).forEach((x, bay) => {
      const next = axes[bay + 1] ?? x;
      inkBox(ink, [x + 2, top, next - x - 4, bottom - top - 1], GLASS);
      inkLine(ink, [Math.round((x + next) / 2), top, Math.round((x + next) / 2), bottom], MULLION);
      if (hash(bay, level + 3) > 0.62) inkBox(ink, [x + 4, top + 2, 3, 3], LIT);
    });
  }
}

/** The third floor walled in block across its first bays, course by course. */
function drawBlocks(ink: Ink, layout: ObraLayout): void {
  const { axes, levels } = layout;
  const bottom = (levels[2] ?? 0) - 2;
  const top = (levels[3] ?? 0) + 3;
  const end = lerp(axes[0] ?? 0, axes[BAYS] ?? 0, 0.46);
  for (let y = bottom, course = 0; y > top; y -= 3, course += 1) {
    const shortened = y < bottom - (bottom - top) * 0.6 ? end - 18 : end;
    for (let x = (axes[0] ?? 0) + 2 + (course % 2) * 3; x + 5 < shortened; x += 6) {
      inkBox(ink, [x, y - 1, 4, 1], BLOCK);
    }
  }
}

/** The top floor: the slab poured to `poured`, formwork and props past it, rebar out of columns. */
function drawTop(ink: Ink, layout: ObraLayout): void {
  const { axes, levels, poured, right } = layout;
  const slab = levels[FLOORS] ?? 0;
  const below = levels[FLOORS - 1] ?? 0;
  inkBeam(ink, [poured, slab + 1, right + 4, slab + 1], FORM);
  for (let x = poured + 3; x < right; x += 6) inkLine(ink, [x, slab + 3, x, below - 1], PROP);
  for (const x of axes) {
    inkLine(ink, [x - 1, slab - 2, x - 1, slab - 8], REBAR);
    inkLine(ink, [x + 2, slab - 2, x + 2, slab - 7], REBAR);
  }
}

/** The frame: columns up to the top slab and every slab, the top one poured only in part. */
function drawFrame(ink: Ink, layout: ObraLayout): void {
  const { axes, levels, left, right, poured } = layout;
  const top = levels[FLOORS] ?? 0;
  for (const x of axes) inkBeam(ink, [x, layout.ground, x, top], STRUCTURE);
  levels.slice(1).forEach((y, index) => {
    const end = index === FLOORS - 1 ? poured : right + 4;
    inkBox(ink, [left - 4, y - 1, end - left + 4, 2], STRUCTURE);
  });
}

function drawGround(ink: Ink, layout: ObraLayout): void {
  const { columns, ground, rows } = layout;
  inkLine(ink, [0, ground + 1, columns, ground + 1], GROUND);
  inkBox(ink, [0, ground + 2, columns, rows - ground - 2], DUST);
}

/** What stands still of the obra: drawn once per size. */
export function drawObra(layout: ObraLayout): Ink {
  const ink = inkOf(layout.columns, layout.rows);
  drawGround(ink, layout);
  drawClosed(ink, layout);
  drawBlocks(ink, layout);
  drawFrame(ink, layout);
  drawTop(ink, layout);
  if (layout.crane) drawCraneFrame(ink, layout.crane, layout.ground);
  return ink;
}

const BEAM: Paint = { cover: 0.9, hue: 'glacial' };
const SLING: Paint = { cover: 0.55, hue: 'polar' };

/**
 * The crane at `time`: its trolley running slowly along the jib and its hook hoisting a beam and
 * lowering it again, swaying a little; its warning lights blink in Racing. `still` holds it.
 */
export function drawCraneLife(ink: Ink, layout: ObraLayout, time: number, still: boolean): void {
  const { crane } = layout;
  if (!crane) return;
  const t = still ? 0 : time;
  const trolley = lerp(crane.pickup, crane.tip, 0.5 + 0.38 * Math.sin(t * 0.31));
  const hook = crane.top + 22 + 10 * Math.sin(t * 0.47);
  const x = trolley + 1.4 * Math.sin(t * 1.7);
  drawTackle(ink, crane, trolley, [x, hook]);
  inkLine(ink, [x, hook + 4, x - 8, hook + 9], SLING);
  inkLine(ink, [x, hook + 4, x + 8, hook + 9], SLING);
  inkBeam(ink, [x - 10, hook + 9, x + 10, hook + 9], BEAM);
  const light = still ? 1 : blink(time, 0);
  inkLight(ink, [crane.tip, crane.top - 2], { cover: light, hue: 'racing' });
  inkLight(ink, [crane.mast, crane.peak - 1], {
    cover: still ? 1 : blink(time, 0.5),
    hue: 'racing',
  });
}
