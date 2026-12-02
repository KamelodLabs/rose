import { orderedThreshold } from '@/shared/lib/dither';

/**
 * Text turned to grain, for the composer's grain (composer-grain.ts): the lines a field would show,
 * set in the field's own face on a canvas, and the grains a Bayer screen lets through them.
 */

/** How a field sets its text, in CSS pixels. */
export type TextFace = {
  /** The canvas font: style, weight, size and family. */
  font: string;
  lineHeight: number;
  /** The font's ascent and descent, which the line box centres between its half-leadings. */
  ascent: number;
  descent: number;
};

/** A byte of coverage per CSS pixel. */
export type Mask = { alpha: Uint8Array; width: number; height: number };

/**
 * A grain of text, a CSS pixel, so grain reads inside a letter like a rail label's: where it sits
 * from the text's top left, and how far along the text, 0 to 1.
 */
export type TextGrain = { x: number; y: number; along: number };

/** Reads the face a field sets its text in; the context measures the font's ascent and descent. */
export function faceOf(field: HTMLElement, context: CanvasRenderingContext2D): TextFace {
  const style = getComputedStyle(field);
  const size = parseFloat(style.fontSize) || 16;
  const font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
  context.font = font;
  const metrics = context.measureText('Hg');
  return {
    font,
    lineHeight: parseFloat(style.lineHeight) || size * 1.2,
    ascent: metrics.fontBoundingBoxAscent || size * 0.8,
    descent: metrics.fontBoundingBoxDescent || size * 0.2,
  };
}

/** How far below a line's top its baseline sits, in CSS pixels. */
function baselineOf(face: TextFace): number {
  return (face.lineHeight - face.ascent - face.descent) / 2 + face.ascent;
}

/**
 * The lines a field `width` CSS pixels wide shows `text` in: broken at its newlines, then after
 * spaces, and inside a word only where the word is longer than a line, as `pre-wrap` text wraps.
 */
export function wrapLines(
  text: string,
  width: number,
  measure: (text: string) => number,
): string[] {
  const lines: string[] = [];
  const fits = (line: string) => measure(line.trimEnd()) <= width;
  for (const paragraph of text.split('\n')) {
    let line = '';
    // Each word keeps the spaces after it, which hang past the line's end rather than wrapping.
    for (const word of paragraph.match(/\S+\s*|\s+/g) ?? []) {
      if (fits(line + word)) {
        line += word;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const letter of word) {
        if (line && !fits(line + letter)) {
          lines.push(line);
          line = '';
        }
        line += letter;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Sets `lines` in `face` on the context's canvas, a CSS pixel a mask byte, and reads them back. */
export function paintText(
  context: CanvasRenderingContext2D,
  lines: string[],
  face: TextFace,
): Mask {
  context.font = face.font;
  const widest = Math.max(1, ...lines.map((line) => context.measureText(line).width));
  const width = Math.ceil(widest) + 2;
  const height = Math.max(1, Math.ceil(lines.length * face.lineHeight));
  // Resizing the canvas clears it and resets its state, the font with the rest.
  context.canvas.width = width;
  context.canvas.height = height;
  context.font = face.font;
  context.fillStyle = '#ffffff';
  context.textBaseline = 'alphabetic';
  const baseline = baselineOf(face);
  lines.forEach((line, index) => context.fillText(line, 0, index * face.lineHeight + baseline));
  const rgba = context.getImageData(0, 0, width, height).data;
  const alpha = new Uint8Array(width * height);
  for (let i = 0; i < alpha.length; i += 1) alpha[i] = rgba[i * 4 + 3] ?? 0;
  return { alpha, width, height };
}

/**
 * The grains of a mask a screen lets through: lit where the coverage, scaled by `share`, passes
 * the grain's 8 x 8 Bayer threshold, so a letter's body keeps `share` of its grain and its soft
 * edges less.
 */
export function textGrains(mask: Mask, share: number): TextGrain[] {
  const grains: TextGrain[] = [];
  const { alpha, width, height } = mask;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const cover = (alpha[y * width + x] ?? 0) / 255;
      if (cover * share > orderedThreshold(x, y)) grains.push({ x, y, along: x / width });
    }
  }
  return grains;
}
