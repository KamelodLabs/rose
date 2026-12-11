import {
  blink,
  clamp,
  hash,
  inkBeam,
  inkBox,
  inkLight,
  inkLine,
  inkMark,
  inkOf,
  inkSolid,
  lerp,
  phaseOf,
  smooth,
  type Ink,
  type Paint,
} from '@/shared/lib/grain-ink';

/**
 * The obra of Evidencia's scene (grain-evidence.ts), finished: a tower of eight floors in Glacial
 * grain whose frame shows on its facade, glazed bays with their mullions, transoms and sills,
 * stacks of balconies with their railings, rooms lit in Polar and a few blinds down; a glazed shop
 * floor under a canopy at its door; a glazed core whose lift rides from floor to floor; a low wing
 * with ribbon windows and a railed terrace on its roof; and on the roof a plant room, two water
 * tanks and a mast whose light blinks. A report points at its floors (counted from the ground
 * floor, 1) and its axes (lettered from A at its left). The obra leaves sky over it for its depth
 * (grain-depth.ts) and room round it for the yard (grain-yard.ts).
 */

export type Point = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

export const FLOORS = 8;

export type BuildingLayout = {
  columns: number;
  rows: number;
  ground: number;
  /** A typical floor's height; the shop floor is a third taller. */
  floor: number;
  bay: number;
  left: number;
  right: number;
  /** The axes' x, left to right: A, B, C… */
  axes: number[];
  /** The slabs from the ground up: `levels[0]` is the ground, `levels[FLOORS]` the roof. */
  levels: number[];
  /** The plant room on the roof. */
  plant: Box;
  core: Box;
  wing: Box | null;
  /** Where the obra ends at its right: the wing's end, or the core's without the wing. */
  end: number;
  /** How far the obra runs back, in pixels up and twice as many to the right (grain-depth.ts). */
  depth: number;
  /** The glass of each bay above the shop floor, for the rooms that light and the glint. */
  windows: Box[];
};

const MARGIN = 14;
const PAVEMENT = 14;
/** The sky kept over the floors: the plant room and the mast, and the depth over the core. */
const SKY = 56;
/** The room kept at each side of the obra for its yard (grain-yard.ts), in floors. */
const YARD = 6.8;
/** A bay's width, in floors; the core's and the wing's, in bays. */
const BAY = 1.45;
const CORE = 0.6;
const WING = 3;
/** The tallest a floor stands in a scene too small for the obra to grow. */
const USUAL_FLOOR = 22;
/**
 * The sky a grown obra keeps over its roof, in floors and pixels: the crane's top, two floors up
 * (the depth and its jib's clearance), its peak over it and some air.
 */
const GROWN_SKY = { floors: 2, pixels: 46 };
/** The bays a grown obra keeps between the two sides of its yard. */
const GROWN_BAYS = 8;

function levelsOf(ground: number, floor: number): number[] {
  const shop = Math.round(floor * 1.35);
  return Array.from({ length: FLOORS + 1 }, (_, level) =>
    level === 0 ? ground : ground - shop - (level - 1) * floor,
  );
}

/** The glass of each bay of floors 2 to 8, bottom up and left to right. */
function windowsOf(axes: number[], levels: number[], floor: number): Box[] {
  const height = Math.max(5, Math.round(floor * 0.55));
  return Array.from({ length: FLOORS - 1 }, (_, index) => index + 2).flatMap((level) =>
    axes.slice(0, -1).map((x, bay) => ({
      x: x + 3,
      y: (levels[level] ?? 0) + 3,
      w: (axes[bay + 1] ?? x) - x - 6,
      h: height,
    })),
  );
}

/** How far the obra runs back: as far as the sky over its core and the room at its right let it. */
function depthOf(core: Box, end: number, columns: number, floor: number): number {
  return Math.max(0, Math.floor(Math.min(core.y - 4, floor * 1.4, (columns - 8 - end) / 2)));
}

/**
 * The room kept at each side of an obra `width` wide besides its bays: the yard's, the crane at its
 * left and its depth and the mixer at its right, where six bays still fit; else a margin and a bay.
 */
function sideOf(columns: number, floor: number, bay: number, width: number): number {
  const yard = Math.round(floor * YARD);
  return columns - yard * 2 - width >= bay * 6 ? yard : MARGIN + bay;
}

/**
 * A typical floor's height on a scene `columns` x `rows`: as the scene's height lets eight floors
 * stand under the sky, between 12 and 22 pixels; and on a larger scene, as large as it lets the
 * floors and the crane over them stand, and the yard, the core, the wing and eight bays lie
 * across it, so a large card's obra fills it as a small one's does.
 */
function floorOf(columns: number, rows: number): number {
  const ground = rows - PAVEMENT;
  const usual = Math.round(clamp((ground - SKY) / (FLOORS + 0.35), 12, USUAL_FLOOR));
  const tall = (ground - GROWN_SKY.pixels) / (FLOORS + 0.35 + GROWN_SKY.floors);
  const wide = columns / (2 * YARD + BAY * (CORE + WING + GROWN_BAYS));
  return Math.max(usual, Math.floor(Math.min(tall, wide)));
}

/**
 * The obra laid out on `columns` x `rows` CSS pixels, centred, as wide as the scene lets it be
 * once its yard has room: up to ten bays, and the wing where it fits.
 */
export function buildingLayout(columns: number, rows: number): BuildingLayout {
  const ground = rows - PAVEMENT;
  const floor = floorOf(columns, rows);
  const bay = Math.round(floor * BAY);
  const coreWidth = Math.round(bay * CORE);
  const wingWidth = columns >= 420 ? bay * WING : 0;
  const side = sideOf(columns, floor, bay, coreWidth + wingWidth);
  const room = columns - side * 2 - coreWidth - wingWidth;
  const bays = clamp(Math.floor(room / bay), 4, 10);
  const left = Math.round((columns - bays * bay - coreWidth - wingWidth) / 2);
  const right = left + bays * bay;
  const axes = Array.from({ length: bays + 1 }, (_, index) => left + index * bay);
  const levels = levelsOf(ground, floor);
  const roof = levels[FLOORS] ?? 0;
  const plantHeight = Math.round(floor * 0.7);
  const core = { x: right, y: roof - plantHeight, w: coreWidth, h: ground - roof + plantHeight };
  const wingTop = levels[3] ?? ground;
  const wing =
    wingWidth > 0 ? { x: right + coreWidth, y: wingTop, w: wingWidth, h: ground - wingTop } : null;
  const end = right + coreWidth + wingWidth;
  return {
    columns,
    rows,
    ground,
    floor,
    bay,
    left,
    right,
    axes,
    levels,
    plant: {
      x: left + Math.round(bay * 1.2),
      y: roof - plantHeight,
      w: Math.round(bay * 2.6),
      h: plantHeight,
    },
    core,
    wing,
    end,
    depth: depthOf(core, end, columns, floor),
    windows: windowsOf(axes, levels, floor),
  };
}

const FRAME: Paint = { cover: 0.92, hue: 'glacial' };
const SLAB: Paint = { cover: 0.96, hue: 'glacial' };
const GLASS: Paint = { cover: 0.24, hue: 'glacial' };
const SHOP: Paint = { cover: 0.3, hue: 'glacial' };
const MULLION: Paint = { cover: 0.56, hue: 'glacial' };
const TRANSOM: Paint = { cover: 0.42, hue: 'glacial' };
const SPANDREL: Paint = { cover: 0.48, hue: 'glacial' };
const SILL: Paint = { cover: 0.42, hue: 'polar' };
const RAIL: Paint = { cover: 0.64, hue: 'polar' };
const BALUSTER: Paint = { cover: 0.34, hue: 'polar' };
const ROOM: Paint = { cover: 0.6, hue: 'polar' };
const BLIND: Paint = { cover: 0.3, hue: 'polar' };
const CANOPY: Paint = { cover: 0.82, hue: 'polar' };
const LOBBY: Paint = { cover: 0.46, hue: 'polar' };
const PARAPET: Paint = { cover: 0.82, hue: 'glacial' };
const PLANT: Paint = { cover: 0.66, hue: 'glacial' };
const LOUVER: Paint = { cover: 0.32, hue: 'glacial' };
const TANK: Paint = { cover: 0.6, hue: 'polar' };
const MAST: Paint = { cover: 0.58, hue: 'polar' };

/** The pavement: its edge and kerb, fading at the scene's ends, and joints clear of the obra. */
function drawPavement(ink: Ink, layout: BuildingLayout): void {
  const { columns, ground, left, end } = layout;
  for (let x = 0; x < columns; x += 1) {
    const fade = smooth(x / 56) * smooth((columns - x) / 24);
    inkMark(ink, x, ground + 1, { cover: 0.55 * fade, hue: 'polar' });
    inkMark(ink, x, ground + 10, { cover: 0.28 * fade, hue: 'polar' });
    if (x % 18 === 0 && (x < left - 4 || x > end + 4)) {
      inkLine(ink, [x, ground + 3, x - 2, ground + 8], { cover: 0.16 * fade, hue: 'polar' });
    }
  }
}

/** The shop floor: glass under a transom, a mullion per bay, the lit lobby under its canopy. */
function drawShopFloor(ink: Ink, layout: BuildingLayout): void {
  const { axes, levels, ground, bay } = layout;
  const top = levels[1] ?? 0;
  const door = Math.floor((axes.length - 1) / 2);
  axes.slice(0, -1).forEach((x, index) => {
    inkBox(ink, [x + 2, top + 4, bay - 4, ground - top - 5], index === door ? LOBBY : SHOP);
    inkLine(ink, [x + 2, top + 8, x + bay - 2, top + 8], TRANSOM);
    if (index !== door) inkLine(ink, [x + bay / 2, top + 8, x + bay / 2, ground - 1], MULLION);
  });
  const doorX = axes[door] ?? 0;
  for (const leaf of [0.3, 0.5, 0.7]) {
    inkLine(ink, [doorX + bay * leaf, top + 10, doorX + bay * leaf, ground - 1], MULLION);
  }
  inkBeam(ink, [doorX - 6, top + 5, doorX + bay + 6, top + 5], CANOPY);
}

type Room = { lit: boolean; blind: boolean; balcony: boolean };

/** A balcony across the lower part of a bay: its rail and its balusters down to the slab. */
function drawBalcony(ink: Ink, glass: Box, bottom: number): void {
  const rail = glass.y + glass.h - Math.round(glass.h * 0.35);
  inkLine(ink, [glass.x - 2, rail, glass.x + glass.w + 2, rail], RAIL);
  for (let x = glass.x - 1; x <= glass.x + glass.w + 1; x += 2) {
    inkLine(ink, [x, rail + 1, x, bottom - 2], BALUSTER);
  }
}

/** A bay: its glass, a room lit or a blind down, mullion and transom, sill, spandrel, balcony. */
function drawBay(ink: Ink, glass: Box, room: Room, bottom: number): void {
  const mid = glass.x + Math.round(glass.w / 2);
  const foot = glass.y + glass.h;
  inkBox(ink, [glass.x, glass.y, glass.w, glass.h], GLASS);
  if (room.lit) {
    const y = glass.y + Math.round(glass.h * 0.35);
    inkBox(ink, [glass.x + 1, y, mid - glass.x - 2, foot - y - 1], ROOM);
    inkBox(ink, [mid + 2, y, glass.x + glass.w - mid - 3, foot - y - 1], ROOM);
  }
  for (let y = glass.y + 1; room.blind && y < glass.y + glass.h * 0.45; y += 2) {
    inkLine(ink, [glass.x + 1, y, glass.x + glass.w - 1, y], BLIND);
  }
  inkLine(ink, [mid, glass.y, mid, foot], MULLION);
  const transom = glass.y + Math.round(glass.h / 3);
  inkLine(ink, [glass.x, transom, glass.x + glass.w, transom], TRANSOM);
  inkLine(ink, [glass.x - 1, foot + 1, glass.x + glass.w + 1, foot + 1], SILL);
  inkBox(ink, [glass.x - 1, foot + 3, glass.w + 2, Math.max(0, bottom - foot - 5)], SPANDREL);
  if (room.balcony) drawBalcony(ink, glass, bottom);
}

/** Floors 2 to 8: each bay's glass, some rooms lit, stacks of balconies every fourth bay. */
function drawFloors(ink: Ink, layout: BuildingLayout): void {
  const bays = layout.axes.length - 1;
  layout.windows.forEach((glass, index) => {
    const level = Math.floor(index / bays) + 2;
    const bay = index % bays;
    const lit = hash(bay * 7 + 1, level * 13 + 5) > 0.76;
    drawBay(
      ink,
      glass,
      { lit, blind: !lit && hash(bay + 40, level) > 0.84, balcony: bay % 4 === 1 && level >= 3 },
      layout.levels[level - 1] ?? 0,
    );
  });
}

/** The frame on the facade: columns on the axes, slab edges, the parapet round the roof. */
function drawFrame(ink: Ink, layout: BuildingLayout): void {
  const { axes, levels, left, right, ground } = layout;
  const roof = levels[FLOORS] ?? 0;
  for (const x of axes) inkBeam(ink, [x - 1, ground, x - 1, roof], FRAME);
  for (const y of levels.slice(1)) inkBox(ink, [left - 2, y - 1, right - left + 4, 1], SLAB);
  inkLine(ink, [left - 2, roof - 4, right + 2, roof - 4], PARAPET);
  inkLine(ink, [left - 2, roof - 4, left - 2, roof - 1], PARAPET);
  inkLine(ink, [right + 2, roof - 4, right + 2, roof - 1], PARAPET);
}

/** Where the mast's light is, over the roof's left. */
export function mastOf(layout: BuildingLayout): Point {
  return {
    x: layout.left + Math.round(layout.bay * 0.5),
    y: (layout.levels[FLOORS] ?? 0) - Math.round(layout.floor * 0.95),
  };
}

/** On the roof: the plant room with its louvres, two water tanks and the mast. */
function drawRoof(ink: Ink, layout: BuildingLayout): void {
  const { plant, levels, right, bay, floor } = layout;
  const roof = levels[FLOORS] ?? 0;
  inkLine(ink, [plant.x, plant.y, plant.x + plant.w, plant.y], PLANT);
  inkLine(ink, [plant.x, plant.y, plant.x, roof - 4], PLANT);
  inkLine(ink, [plant.x + plant.w, plant.y, plant.x + plant.w, roof - 4], PLANT);
  for (let x = plant.x + 3; x < plant.x + plant.w - 1; x += 3) {
    inkLine(ink, [x, plant.y + 3, x, roof - 6], LOUVER);
  }
  const tank = {
    w: Math.max(5, Math.round(floor * 0.38)),
    h: Math.max(5, Math.round(floor * 0.42)),
  };
  for (const x of [right - Math.round(bay * 2.3), right - Math.round(bay * 1.5)]) {
    const top = roof - 5 - tank.h;
    inkLine(ink, [x + 1, top, x + tank.w - 1, top], TANK);
    inkBox(ink, [x, top + 1, tank.w, Math.round(tank.h * 0.4)], TANK);
    inkBox(
      ink,
      [x, top + Math.round(tank.h * 0.4) + 3, tank.w, tank.h - Math.round(tank.h * 0.4) - 3],
      TANK,
    );
  }
  const mast = mastOf(layout);
  inkLine(ink, [mast.x, roof - 5, mast.x, mast.y], MAST);
  inkLine(ink, [mast.x - 2, mast.y + 4, mast.x + 2, mast.y + 4], MAST);
}

/** The glazed core beside the tower, its floors marked, rising over the roof to the lift's room. */
function drawCore(ink: Ink, layout: BuildingLayout): void {
  const { core, levels, ground } = layout;
  inkBox(ink, [core.x + 1, core.y + 1, core.w - 2, ground - core.y - 2], {
    cover: 0.2,
    hue: 'glacial',
  });
  inkLine(ink, [core.x + core.w, core.y, core.x + core.w, ground], FRAME);
  inkLine(ink, [core.x, core.y, core.x + core.w, core.y], FRAME);
  inkLine(ink, [core.x, core.y, core.x, levels[FLOORS] ?? 0], FRAME);
  for (const y of levels.slice(1)) inkLine(ink, [core.x, y, core.x + core.w, y], MULLION);
}

/** The low wing: three floors of ribbon windows and a terrace on its roof behind a railing. */
function drawWing(ink: Ink, layout: BuildingLayout): void {
  const { wing, levels, ground } = layout;
  if (!wing) return;
  const end = wing.x + wing.w;
  inkBeam(ink, [end - 1, ground, end - 1, wing.y], FRAME);
  for (let level = 1; level <= 3; level += 1) {
    const top = levels[level] ?? 0;
    const band = {
      x: wing.x + 3,
      y: top + 4,
      w: wing.w - 7,
      h: Math.max(4, (levels[level - 1] ?? 0) - top - 9),
    };
    inkBox(ink, [wing.x, top - 1, wing.w, 1], SLAB);
    inkBox(ink, [band.x, band.y, band.w, band.h], level === 1 ? SHOP : GLASS);
    for (let x = band.x + 6; x < band.x + band.w; x += 7) {
      inkLine(ink, [x, band.y, x, band.y + band.h], MULLION);
    }
  }
  inkLine(ink, [wing.x, wing.y - 5, end, wing.y - 5], RAIL);
  for (let x = wing.x + 1; x < end; x += 3) inkLine(ink, [x, wing.y - 4, x, wing.y - 2], BALUSTER);
}

/** What stands still of the scene: drawn once per size. */
export function drawBuilding(layout: BuildingLayout): Ink {
  const ink = inkOf(layout.columns, layout.rows);
  drawPavement(ink, layout);
  drawWing(ink, layout);
  drawCore(ink, layout);
  drawShopFloor(ink, layout);
  drawFloors(ink, layout);
  drawFrame(ink, layout);
  drawRoof(ink, layout);
  return ink;
}

/** The lift's stops, in the order it serves them, and how long it rides and waits at each. */
const STOPS = [1, 6, 3, 8, 2, 5, 7, 4];
const LEG = 3.2;
const RIDE = 1.5;

/** The lift's floor line at `time`: riding from stop to stop, waiting at each. */
export function liftAt(layout: BuildingLayout, time: number): number {
  const leg = Math.floor(time / LEG);
  const from = STOPS[leg % STOPS.length] ?? 1;
  const to = STOPS[(leg + 1) % STOPS.length] ?? 1;
  const ride = smooth((time - leg * LEG) / RIDE);
  return lerp(layout.levels[from - 1] ?? 0, layout.levels[to - 1] ?? 0, ride);
}

function drawLift(ink: Ink, layout: BuildingLayout, time: number): void {
  const { core, floor } = layout;
  const height = Math.max(4, Math.round(floor * 0.62));
  const top = Math.round(liftAt(layout, time)) - 1 - height;
  const middle = core.x + Math.round(core.w / 2);
  inkLine(ink, [middle, core.y + 2, middle, top - 1], { cover: 0.3, hue: 'polar' });
  inkSolid(ink, [core.x + 2, top, core.w - 4, height]);
  inkBox(ink, [core.x + 2, top, core.w - 4, height], { cover: 0.74, hue: 'polar' });
}

const GLINT: Paint = { cover: 0.34, hue: 'polar' };
const GLINT_EVERY = 11;
const GLINT_FOR = 1.6;

/** A light crossing the glass, slanted, every few seconds: two bands, a wide and a thin one. */
function drawGlint(ink: Ink, layout: BuildingLayout, time: number): void {
  const p = (phaseOf(time, GLINT_EVERY) * GLINT_EVERY) / GLINT_FOR;
  if (p >= 1) return;
  const center = lerp(layout.left - 60, layout.right + 60, p);
  const roof = layout.levels[FLOORS] ?? 0;
  for (const glass of layout.windows) {
    for (let y = glass.y; y <= glass.y + glass.h; y += 1) {
      const slant = center - (y - roof) * 0.45;
      for (let x = glass.x; x <= glass.x + glass.w; x += 1) {
        const off = Math.abs(x - slant);
        if (off < 4 || Math.abs(off - 9) < 0.6) inkMark(ink, x, y, GLINT);
      }
    }
  }
}

/** Rooms that light up and go dark again, one after another. */
function drawRooms(ink: Ink, layout: BuildingLayout, time: number): void {
  const { windows } = layout;
  for (let k = 0; k < 4; k += 1) {
    const period = 6 + k * 1.7;
    const shifted = time + k * 2.1;
    const glass = windows[Math.floor(hash(k + 31, Math.floor(shifted / period)) * windows.length)];
    const u = phaseOf(shifted, period);
    const light = smooth(u / 0.12) * (1 - smooth((u - 0.7) / 0.12));
    if (!glass || light <= 0.02) continue;
    const y = glass.y + Math.round(glass.h * 0.35);
    inkBox(ink, [glass.x + 1, y, glass.w - 2, glass.y + glass.h - y - 1], {
      cover: 0.6 * light,
      hue: 'polar',
    });
  }
}

/**
 * What lives in the obra at `time`: the lift riding, the mast's light blinking, a glint crossing
 * the glass and rooms lighting up. `still` holds the lift at a floor and the light on.
 */
export function drawBuildingLife(
  ink: Ink,
  layout: BuildingLayout,
  time: number,
  still: boolean,
): void {
  drawLift(ink, layout, still ? LEG * 2 : time);
  const mast = mastOf(layout);
  inkLight(ink, [mast.x, mast.y - 1], { cover: still ? 0.9 : blink(time, 0.3), hue: 'polar' });
  if (still) return;
  drawGlint(ink, layout, time);
  drawRooms(ink, layout, time);
}
