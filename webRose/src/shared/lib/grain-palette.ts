/** A colour as 0 to 255 channels. */
export type Rgb = readonly [number, number, number];

/** KDL's three anchors as a grain canvas paints them: Polar (the text colour), Glacial and Racing. */
export type GrainPalette = { polar: Rgb; glacial: Rgb; racing: Rgb };

/** Reads a CSS colour back from the context, where any syntax comes out as #rrggbb. */
function parseColor(context: CanvasRenderingContext2D, value: string): Rgb | null {
  if (!value) return null;
  context.fillStyle = '#000000';
  context.fillStyle = value;
  const [, r, g, b] = /^#(\w{2})(\w{2})(\w{2})$/.exec(String(context.fillStyle)) ?? [];
  return r && g && b ? [parseInt(r, 16), parseInt(g, 16), parseInt(b, 16)] : null;
}

/** One of the element's grain colours, a custom property set in globals.css, or `fallback`. */
export function readColor(
  element: HTMLElement,
  context: CanvasRenderingContext2D,
  name: string,
  fallback: Rgb,
): Rgb {
  const value = getComputedStyle(element).getPropertyValue(name).trim();
  return parseColor(context, value) ?? fallback;
}

/**
 * The anchors are the element's `--grain-polar`, `--grain-glacial` and `--grain-racing`, set in
 * globals.css; the context only reads them back.
 */
export function readPalette(element: HTMLElement, context: CanvasRenderingContext2D): GrainPalette {
  return {
    polar: readColor(element, context, '--grain-polar', [241, 243, 244]),
    glacial: readColor(element, context, '--grain-glacial', [156, 198, 224]),
    racing: readColor(element, context, '--grain-racing', [228, 0, 43]),
  };
}
