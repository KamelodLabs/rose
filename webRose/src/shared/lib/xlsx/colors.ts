import { childNamed, type XmlElement } from './xml';

/** Excel's theme colour index order: light and dark text and background, then the accents. */
const THEME_ORDER = [
  'lt1',
  'dk1',
  'lt2',
  'dk2',
  'accent1',
  'accent2',
  'accent3',
  'accent4',
  'accent5',
  'accent6',
  'hlink',
  'folHlink',
];

/** Reads `a:clrScheme` from a theme part into Excel's theme colour order, as `#RRGGBB`. */
export function readThemeColors(theme: XmlElement | null): (string | null)[] {
  const scheme = theme ? findDeep(theme, 'clrScheme') : undefined;
  return THEME_ORDER.map((name) => {
    const slot = scheme ? childNamed(scheme, name) : undefined;
    const color = slot?.children[0];
    const value = color?.attributes.val ?? '';
    const hex = /^[0-9a-f]{6}$/i.test(value) ? value : (color?.attributes.lastClr ?? '');
    return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex.toUpperCase()}` : null;
  });
}

function findDeep(element: XmlElement, name: string): XmlElement | undefined {
  if (element.name === name) return element;
  for (const child of element.children) {
    const found = findDeep(child, name);
    if (found) return found;
  }
  return undefined;
}

function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  if (max === min) return [0, 0, lightness];
  const delta = max - min;
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  const hue =
    max === r
      ? (g - b) / delta + (g < b ? 6 : 0)
      : max === g
        ? (b - r) / delta + 2
        : (r - g) / delta + 4;
  return [hue / 6, saturation, lightness];
}

function channel(p: number, q: number, t: number): number {
  const wrapped = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
  if (wrapped < 1 / 6) return p + (q - p) * 6 * wrapped;
  if (wrapped < 1 / 2) return q;
  if (wrapped < 2 / 3) return p + (q - p) * (2 / 3 - wrapped) * 6;
  return p;
}

function toHex([hue, saturation, lightness]: [number, number, number]): string {
  const q =
    lightness < 0.5
      ? lightness * (1 + saturation)
      : lightness + saturation - lightness * saturation;
  const p = 2 * lightness - q;
  const rgb =
    saturation === 0
      ? [lightness, lightness, lightness]
      : [channel(p, q, hue + 1 / 3), channel(p, q, hue), channel(p, q, hue - 1 / 3)];
  return `#${rgb
    .map((value) =>
      Math.round(value * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
    .toUpperCase()}`;
}

/** Applies an Excel tint (-1 darker … 1 lighter) to a colour, the way Excel shades theme colours. */
export function applyTint(hex: string, tint: number): string {
  if (!tint) return hex;
  const [hue, saturation, lightness] = toHsl(hex);
  const shaded = tint < 0 ? lightness * (1 + tint) : lightness * (1 - tint) + tint;
  return toHex([hue, saturation, Math.min(1, Math.max(0, shaded))]);
}
