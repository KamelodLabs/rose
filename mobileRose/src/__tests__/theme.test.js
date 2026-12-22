/* global __dirname, describe, expect, it */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { themes, tint } from '@/shared/theme/theme';

const root = resolve(__dirname, '../../..');
const read = (file) => readFileSync(resolve(root, file), 'utf8');
const kdlCss = read('design-system/kamelod/dist/css/native.css');
const webCss = read('webRose/src/app/globals.css');
const productTokens = read('design-system/duspine/tokens.yaml');

const aliases = {
  canvas: 'surface-canvas',
  surface: 'surface-surface',
  raised: 'surface-raised',
  inset: 'surface-inset',
  ink: 'content-primary',
  muted: 'content-secondary',
  line: 'border-decorative',
  'control-line': 'border-interactive',
  primary: 'action-primary-background-rest',
  'primary-hover': 'action-primary-background-hover',
  'primary-pressed': 'action-primary-background-pressed',
  'on-primary': 'action-primary-foreground',
  context: 'surface-context',
  'on-context': 'content-on-context',
  focus: 'focus',
  danger: 'feedback-danger-foreground',
  'danger-bg': 'feedback-danger-background',
  warning: 'feedback-warning-foreground',
  'warning-bg': 'feedback-warning-background',
  success: 'feedback-success-foreground',
  'success-bg': 'feedback-success-background',
  info: 'feedback-info-foreground',
  'info-bg': 'feedback-info-background',
};

// The KDL appearance each system scheme selects.
const appearances = { light: 'light', dark: 'amoled' };

const chartTokens = {
  light: ['racing-700', 'glacial-700'],
  amoled: ['racing-300', 'glacial-300'],
};

function colorsIn(source, pattern) {
  return Object.fromEntries(
    Array.from(source.matchAll(pattern), ([, key, value]) => [key, value.toUpperCase()]),
  );
}

function luminance(hex) {
  const channel = (offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(fg, bg) {
  const [a, b] = [luminance(fg), luminance(bg)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe('Duspine mobile theme', () => {
  it.each(['light', 'dark'])('maps system %s to its pinned palette on both apps', (scheme) => {
    const appearance = appearances[scheme];
    const kdlSelector =
      appearance === 'light' ? ':root, [data-theme=light]{' : `[data-theme=${appearance}]{`;
    const kdl = colorsIn(
      kdlCss.split(kdlSelector)[1].split('}')[0],
      /--kdl-([\w-]+): (#[\da-f]{6});/gi,
    );
    const web = webCss.split(':root {')[scheme === 'light' ? 1 : 2].split('}')[0];
    expect(web).toContain(`color-scheme: ${scheme};`);
    const yaml =
      productTokens.match(
        new RegExp(`^  ${appearance}:\\r?\\n    color:\\r?\\n((?: {6}[^\\r\\n]+\\r?\\n)+)`, 'm'),
      )?.[1] ?? '';
    const expected = Object.fromEntries(
      Object.entries(aliases).map(([key, token]) => [key, kdl[`semantic-color-${token}`]]),
    );
    const [physical, financial] = chartTokens[appearance];
    expected['chart-physical'] = kdl[`primitive-color-${physical}`];
    expected['chart-financial'] = kdl[`primitive-color-${financial}`];
    // A2 overrides retain KDL roles while using the local product palette.
    const product = colorsIn(yaml, /([\w-]+): '(#[\da-f]{6})'/gi);
    for (const key of Object.keys(expected)) {
      if (
        [
          'canvas',
          'control-line',
          'inset',
          'raised',
          'ink',
          'muted',
          'line',
          'primary',
          'primary-hover',
          'primary-pressed',
          'on-primary',
          'context',
          'on-context',
          'chart-physical',
          'info',
          'info-bg',
        ].includes(key)
      )
        expected[key] = product[key];
    }
    expect(Object.values(expected)).not.toContain(undefined);
    expect(colorsIn(web, /--([\w-]+): (#[\da-f]{6});/gi)).toEqual(expected);
    expect(colorsIn(yaml, /([\w-]+): '(#[\da-f]{6})'/gi)).toEqual(expected);
    expect(
      Object.fromEntries(
        Object.entries(themes[scheme].colors).map(([key, value]) => [
          key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`),
          value,
        ]),
      ),
    ).toEqual(expected);
  });

  it.each(['light', 'dark'])(
    'keeps %s action, context, status and chart pairs readable',
    (scheme) => {
      const c = themes[scheme].colors;
      for (const background of [c.primary, c.primaryHover, c.primaryPressed]) {
        expect(contrast(c.onPrimary, background)).toBeGreaterThanOrEqual(4.5);
      }
      for (const [foreground, background] of [
        [c.onContext, c.context],
        [c.info, c.infoBg],
        [c.danger, c.dangerBg],
        [c.warning, c.warningBg],
        [c.success, c.successBg],
      ]) {
        expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
      }
      for (const background of [c.canvas, c.surface, c.raised, c.context]) {
        expect(contrast(c.focus, background)).toBeGreaterThanOrEqual(3);
        expect(contrast(c.controlLine, background)).toBeGreaterThanOrEqual(3);
      }
      for (const color of [c.chartPhysical, c.chartFinancial]) {
        expect(contrast(color, c.surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(color, c.inset)).toBeGreaterThanOrEqual(3);
      }
    },
  );

  it('keeps app chrome and configured assets on the Duspine Glacial palette', () => {
    const layout = read('webRose/src/app/layout.tsx');
    const icon = read('webRose/public/favicon.svg');
    const { expo } = JSON.parse(read('mobileRose/app.json'));
    const [, splash] = expo.plugins.find(
      (plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
    );
    expect(expo.userInterfaceStyle).toBe('automatic');
    expect(expo.primaryColor).toBe(themes.light.colors.primary);
    expect(splash.backgroundColor).toBe(themes.light.colors.canvas);
    expect(splash.dark.backgroundColor).toBe(themes.dark.colors.canvas);
    expect(expo.android.adaptiveIcon.backgroundColor).toBe(themes.light.colors.canvas);
    for (const file of [
      expo.icon,
      expo.web.favicon,
      expo.android.adaptiveIcon.foregroundImage,
      expo.android.adaptiveIcon.monochromeImage,
      splash.image,
      splash.dark.image,
    ]) {
      expect(existsSync(resolve(root, 'mobileRose', file))).toBe(true);
    }
    for (const scheme of ['light', 'dark']) {
      expect(layout).toContain(
        `'(prefers-color-scheme: ${scheme})', color: '${themes[scheme].colors.canvas}'`,
      );
      expect(icon).toContain(`rect { fill: ${themes[scheme].colors.context}; }`);
      expect(icon).toContain(`path { stroke: ${themes[scheme].colors.onContext}; }`);
    }
  });

  it('keeps shared typography, spacing and target sizes', () => {
    expect(themes.light.fonts.display).toBe('SpaceGrotesk');
    expect(themes.light.fonts.sans).toBe('InstrumentSans');
    expect(themes.light.fonts.mono).toBe('SourceCodePro');
    expect(themes.light.spacing.lg).toBe(16);
    expect(themes.light.radii.control).toBe(10);
    expect(themes.light.layout.minTarget).toBe(44);
    expect(themes.dark.layout.minTarget).toBe(themes.light.layout.minTarget);
    expect(tint('#146C2E', '38')).toBe('#146C2E38');
  });
});
