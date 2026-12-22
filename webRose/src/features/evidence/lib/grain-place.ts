import { clamp } from '@/shared/lib/grain-ink';
import { FLOORS, type Box, type BuildingLayout } from './grain-building';

/**
 * Where a report points on the scene's obra, read from what its `Dónde` says (grain-report.ts): a
 * floor ("Nivel 3", "N3", "piso 3", "PB"), an axis ("eje C", "C-4", "columna C") or the roof
 * ("azotea"). Floors count from the ground floor, 1; axes are lettered from A at the obra's left.
 * Whatever it does not recognise points at the whole obra.
 */
export type Target = { floor: number | null; axis: number | null; roof: boolean };

const FLOOR = /\b(?:nivel|niv|piso|planta|n)\.?\s*-?\s*(\d{1,2})\b/i;
const GROUND = /\b(?:pb|planta\s+baja|s[oó]tano|estacionamiento|acceso|lobby|vest[ií]bulo)\b/i;
const ROOF = /\b(?:azotea|techo|cubierta)\b/i;
const AXIS = /\beje\s*([a-z])\b|\b([a-z])\s*[-–]\s*\d{1,2}\b|\bcolumna\s+([a-z])\b/i;

/** What a place says of the obra; `null` while it says nothing. */
export function readPlace(place: string): Target | null {
  if (place.trim() === '') return null;
  const floor = FLOOR.exec(place);
  const letter = AXIS.exec(place)?.slice(1).find(Boolean);
  return {
    floor: floor ? Number(floor[1]) : GROUND.test(place) ? 1 : null,
    axis: letter ? letter.toLowerCase().charCodeAt(0) - 97 : null,
    roof: ROOF.test(place),
  };
}

const PAD = 3;

/** The whole obra: its tower from the plant room down, its core and its wing. */
export function wholeZone(layout: BuildingLayout): Box {
  const { left, plant, wing, core, ground } = layout;
  const end = wing ? wing.x + wing.w : core.x + core.w;
  const top = plant.y - PAD;
  return { x: left - PAD, y: top, w: end - left + PAD * 2, h: ground - top + 1 };
}

function roofZone(layout: BuildingLayout): Box {
  const { left, right, plant, levels } = layout;
  const top = plant.y - PAD;
  return { x: left - PAD, y: top, w: right - left + PAD * 2, h: (levels[FLOORS] ?? 0) + 1 - top };
}

/** The floor's band, slab to slab, or the tower's full height. */
function bandOf(layout: BuildingLayout, floor: number | null): { top: number; bottom: number } {
  const { levels, ground } = layout;
  if (floor === null) return { top: (levels[FLOORS] ?? 0) - 1, bottom: ground + 1 };
  const level = clamp(floor, 1, FLOORS);
  return { top: (levels[level] ?? 0) - 1, bottom: (levels[level - 1] ?? 0) + 1 };
}

/**
 * The part of the obra a target points at: a floor's band across the tower, an axis's column from
 * the roof to the ground, a bay of a floor round its axis where it says both, or the roof.
 */
export function zoneOf(layout: BuildingLayout, target: Target): Box {
  if (target.roof) return roofZone(layout);
  const axis = target.axis === null ? undefined : layout.axes[target.axis];
  if (target.floor === null && axis === undefined) return wholeZone(layout);
  const band = bandOf(layout, target.floor);
  const span =
    axis === undefined
      ? { x: layout.left - PAD, w: layout.right - layout.left + PAD * 2 }
      : { x: axis - Math.round(layout.bay / 2), w: layout.bay };
  return { x: span.x, y: band.top, w: span.w, h: band.bottom - band.top };
}

/** Whether a target points at a part of the obra rather than all of it. */
export function pointsAtPart(layout: BuildingLayout, target: Target | null): boolean {
  if (!target) return false;
  return target.roof || target.floor !== null || layout.axes[target.axis ?? -1] !== undefined;
}
