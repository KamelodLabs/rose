import { useEffect, type RefObject } from 'react';
import { orderedThreshold } from '@/shared/lib/dither';
import { readPalette, type Rgb } from '@/shared/lib/grain-palette';

/**
 * The rail's grain, see `.brand-grain` and `.nav-label` in globals.css: ordered dot screens painted
 * once as images and laid one image pixel per device pixel (`--grain-px`), so the grain stays on the
 * device pixels like the orb's. A grain is opaque where its share passes its 8 x 8 Bayer threshold
 * (shared/lib/dither.ts), never between, so a share of 0.5 lets every other grain through.
 *
 * - `--grain-dense` and `--grain-sparse`: one Bayer period, 8 x 8, that tiles without a seam.
 * - `--ramp` on each label marked `data-ramp`: Glacial grain whose share rises along the label, from
 *   none at its start to all of it at its end, in grains of a CSS pixel so they read in a letter.
 */

/** The screens, by name, and the share of the grain each lets through. */
export const SCREENS = { dense: 0.7, sparse: 0.4 } as const;

/** Where along a label, as shares of its width, Glacial starts to mix in and where it has taken over. */
export const RAMP = { from: 0.08, to: 0.82 } as const;

/** A grain of Bayer screen that lets `share` through: opaque or clear, never between. */
export function screenAlpha(x: number, y: number, share: number): number {
  return share > orderedThreshold(x, y) ? 255 : 0;
}

/** The ramp's share `x` columns along a label of `columns`: none at its start, all at its end. */
export function rampShare(x: number, columns: number): number {
  const along = x / Math.max(columns - 1, 1);
  const t = Math.min(Math.max((along - RAMP.from) / (RAMP.to - RAMP.from), 0), 1);
  return t * t * (3 - 2 * t);
}

/** Paints grain as a PNG data URL, `rgb` where its share passes the grain's threshold. */
function paint(
  context: CanvasRenderingContext2D,
  [width, height]: readonly [number, number],
  share: (x: number, y: number) => number,
  rgb: Rgb = [0, 0, 0],
): string {
  context.canvas.width = Math.max(width, 1);
  context.canvas.height = Math.max(height, 1);
  const image = context.createImageData(context.canvas.width, context.canvas.height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (screenAlpha(x, y, share(x, y))) image.data.set([...rgb, 255], (y * width + x) * 4);
    }
  }
  context.putImageData(image, 0, 0);
  return `url(${context.canvas.toDataURL('image/png')})`;
}

/**
 * Paints a label's ramp in `rgb`, one image pixel a grain of a CSS pixel (whole device pixels, at
 * least one), as wide as the label and one Bayer period tall, to tile down it. A label that is not
 * laid out, such as on a narrow screen where the rail is hidden, keeps what it had.
 */
function paintRamp(context: CanvasRenderingContext2D, label: HTMLElement, ratio: number, rgb: Rgb) {
  const width = label.getBoundingClientRect().width;
  if (width === 0) return;
  const grain = Math.max(Math.round(ratio), 1);
  const columns = Math.ceil((width * ratio) / grain);
  label.style.setProperty(
    '--ramp',
    paint(context, [columns, 8], (x) => rampShare(x, columns), rgb),
  );
  label.style.setProperty('--ramp-width', `${(columns * grain) / ratio}px`);
  label.style.setProperty('--ramp-height', `${(8 * grain) / ratio}px`);
}

/** Paints all of the rail's grain for the screen's density and colours, and marks it `data-grain`. */
function paintRail(rail: HTMLElement, context: CanvasRenderingContext2D): void {
  const ratio = window.devicePixelRatio || 1;
  rail.style.setProperty('--grain-px', `${1 / ratio}px`);
  for (const [name, share] of Object.entries(SCREENS)) {
    rail.style.setProperty(
      `--grain-${name}`,
      paint(context, [8, 8], () => share),
    );
  }
  const { glacial } = readPalette(rail, context);
  for (const label of rail.querySelectorAll<HTMLElement>('[data-ramp]')) {
    paintRamp(context, label, ratio, glacial);
  }
  rail.dataset.grain = '';
}

/**
 * Hands the rail its grain, and paints it again when the screen's density or the colour scheme
 * changes, or a label's width does, since a ramp is as wide as its label: as the fonts come in, or
 * when the rail shows. Without a 2D canvas nothing is marked, and what the grain would draw stays
 * hidden: the name stands plain and the labels in their own colour.
 */
export function useGrainScreens(ref: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const rail = ref.current;
    // jsdom has no 2D canvas at all.
    if (!rail || typeof CanvasRenderingContext2D === 'undefined') return;
    const context = document.createElement('canvas').getContext('2d');
    if (!context) return;
    const scheme = window.matchMedia('(prefers-color-scheme: dark)');
    let density: MediaQueryList | null = null;
    const repaint = () => {
      paintRail(rail, context);
      density?.removeEventListener('change', repaint);
      density = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      density.addEventListener('change', repaint);
    };
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(repaint);
    rail.querySelectorAll('[data-ramp]').forEach((label) => resize?.observe(label));
    repaint();
    scheme.addEventListener('change', repaint);
    return () => {
      resize?.disconnect();
      scheme.removeEventListener('change', repaint);
      density?.removeEventListener('change', repaint);
    };
  }, [ref]);
}
