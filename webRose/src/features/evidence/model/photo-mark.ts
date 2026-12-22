/**
 * A mark left with the brush on a photo of an incidencia (DEC-035): strokes drawn over the photo,
 * each a run of points in fractions of the photo's width and height from its top left corner, so a
 * mark lands on the same place at any size, in a thumbnail as in the inspector. It keeps the ink it
 * was drawn in and the photo's shape, which frames it before the photo loads. A mark always goes
 * with the note that says what it points at.
 */

/** The brush's inks: KDL's three anchors, each drawn over a dark halo so it reads on any photo. */
export type MarkInk = 'racing' | 'glacial' | 'polar';
export const MARK_INKS: readonly MarkInk[] = ['racing', 'glacial', 'polar'];

export const inkLabel: Record<MarkInk, string> = {
  racing: 'Rojo',
  glacial: 'Azul',
  polar: 'Blanco',
};

/** A point of a stroke: across and down the photo, each from 0 to 1. */
export type MarkPoint = readonly [number, number];
export type MarkStroke = readonly MarkPoint[];

export type PhotoMark = {
  photoId: string;
  ink: MarkInk;
  /** The photo's width over its height, as it was shown when it was marked. */
  aspect: number;
  strokes: readonly MarkStroke[];
};

/** Limits of a mark, which the brush and the server action both hold to. */
export const MARK_STROKES_MAX = 24;
export const MARK_POINTS_MAX = 2000;
export const ASPECT_MIN = 0.1;
export const ASPECT_MAX = 10;
/** Room for the strokes as JSON: every point of a mark at its longest, and the brackets. */
const STROKES_TEXT_MAX = 64_000;

/** Four decimals: a tenth of a millimetre across a photo printed a metre wide. */
const PLACES = 10_000;

function fraction(value: number): number {
  return Math.round(Math.min(1, Math.max(0, value)) * PLACES) / PLACES;
}

/** A point of a stroke, kept inside the photo, to four decimals. */
export function pointAt(x: number, y: number): MarkPoint {
  return [fraction(x), fraction(y)];
}

/** How many points the strokes hold between them. */
export function pointsIn(strokes: readonly MarkStroke[]): number {
  return strokes.reduce((sum, stroke) => sum + stroke.length, 0);
}

function isPoint(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((part) => typeof part === 'number' && Number.isFinite(part))
  );
}

function strokeOf(value: unknown): MarkStroke | null {
  if (!Array.isArray(value) || value.length === 0 || !value.every(isPoint)) return null;
  return value.map(([x, y]) => pointAt(x, y));
}

/** Strokes as a form sends them and the database keeps them: `[[[x, y], …], …]`. */
export function writeStrokes(strokes: readonly MarkStroke[]): string {
  return JSON.stringify(strokes);
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Strokes read back from what was sent or stored, each point kept inside the photo; `null` when
 * they are not strokes, none was drawn, or there are more than a mark takes.
 */
export function readStrokes(text: string): MarkStroke[] | null {
  if (text.length > STROKES_TEXT_MAX) return null;
  const value = parsed(text);
  if (!Array.isArray(value) || value.length === 0 || value.length > MARK_STROKES_MAX) return null;
  const strokes = value.map(strokeOf).filter((stroke) => stroke !== null);
  if (strokes.length !== value.length) return null;
  return pointsIn(strokes) <= MARK_POINTS_MAX ? strokes : null;
}

/** A box on the photo, in fractions of its width (across) and height (down). */
export type MarkBox = { left: number; top: number; right: number; bottom: number };

/** The box round the strokes. */
export function boxOf(strokes: readonly MarkStroke[]): MarkBox {
  const points = strokes.flat();
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
  };
}

/** How far from the photo's edge a pin keeps, so it shows whole. */
const PIN_EDGE = 0.04;

/** Where a mark's pin stands: at the top right corner of its strokes, off what they point at. */
export function pinOf(strokes: readonly MarkStroke[]): MarkPoint {
  const box = boxOf(strokes);
  const keep = (value: number) => Math.min(1 - PIN_EDGE, Math.max(PIN_EDGE, value));
  return [keep(box.right), keep(box.top)];
}

/** The SVG units a photo's height takes on its marks' drawing: its width is `aspect` times that. */
export const UNITS = 1000;

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * A stroke as an SVG path on a drawing `aspect` times as wide as it is tall (UNITS high), smoothed
 * through the middle of each pair of points; a stroke of one point is a dot.
 */
export function pathOf(stroke: MarkStroke, aspect: number): string {
  const at = ([x, y]: MarkPoint) => `${round(x * aspect * UNITS)} ${round(y * UNITS)}`;
  const [first, ...rest] = stroke;
  if (!first) return '';
  const last = rest.at(-1);
  if (!last) return `M${at(first)}h0`;
  const curves = rest.slice(0, -1).map((point, index) => {
    const next = rest[index + 1] ?? last;
    const middle: MarkPoint = [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2];
    return `Q${at(point)} ${at(middle)}`;
  });
  return `M${at(first)}${curves.join('')}L${at(last)}`;
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * What a mark's thumbnail shows of its photo: its strokes with room round them, in the thumbnail's
 * shape (its width over its height), inside the photo.
 */
export function cropOf(mark: Pick<PhotoMark, 'strokes' | 'aspect'>, shape: number): MarkBox {
  const { aspect } = mark;
  const box = boxOf(mark.strokes);
  // In heights of the photo, so across and down measure alike.
  const across = (box.right - box.left) * aspect;
  const down = box.bottom - box.top;
  const room = Math.max(across, down) * 0.4 + 0.06;
  const width = Math.min(Math.max(across + room * 2, (down + room * 2) * shape), aspect, shape);
  const height = width / shape;
  const x = clamp(((box.left + box.right) / 2) * aspect - width / 2, 0, aspect - width);
  const y = clamp((box.top + box.bottom) / 2 - height / 2, 0, 1 - height);
  return { left: x / aspect, top: y, right: (x + width) / aspect, bottom: y + height };
}

const percent = (value: number) => `${Math.round(value * 1000) / 10}%`;

/**
 * How the whole photo is laid in a box that shows only `crop` of it: its size and offset, in
 * percent of the box.
 */
export function framing(crop: MarkBox): {
  width: string;
  height: string;
  left: string;
  top: string;
} {
  const width = crop.right - crop.left;
  const height = crop.bottom - crop.top;
  return {
    width: percent(1 / width),
    height: percent(1 / height),
    left: percent(-crop.left / width),
    top: percent(-crop.top / height),
  };
}
