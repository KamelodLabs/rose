import { inkMark, type Ink, type Paint } from '@/shared/lib/grain-ink';
import type { Point } from './grain-building';

/**
 * Small marks set grain by grain in Evidencia's scene: figures and letters three grains wide and
 * five tall for the obra's floors and axes, and any bitmap given row by row.
 */

const GLYPHS: Record<string, readonly string[]> = {
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
};

/** The letter of axis `index`: A, B, C… */
export function axisLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

/** A bitmap, `1` for grain, row by row from `at`. */
export function drawBits(ink: Ink, rows: readonly string[], at: Point, paint: Paint): void {
  rows.forEach((row, dy) => {
    [...row].forEach((bit, dx) => {
      if (bit === '1') inkMark(ink, at.x + dx, at.y + dy, paint);
    });
  });
}

export function textWidth(text: string): number {
  return Math.max(0, text.length * 4 - 1);
}

/** `text` from `at`, a grain between characters. */
export function drawText(ink: Ink, text: string, at: Point, paint: Paint): void {
  [...text].forEach((character, index) => {
    drawBits(ink, GLYPHS[character] ?? [], { x: at.x + index * 4, y: at.y }, paint);
  });
}
