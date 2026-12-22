import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
it('keeps web Section aligned with KDL light and AMOLED semantic roles', () => {
  const css = readFileSync('src/app/globals.css', 'utf8');
  const source = readFileSync('../design-system/duspine/tokens.yaml', 'utf8').split(
    'semantic:',
  )[1]!;
  const colors = [...source.matchAll(/^      ([\w-]+): '(#[\da-f]{6})'/gim)];
  expect(colors.length).toBeGreaterThan(40);
  for (const [, key, value] of colors)
    expect(css.includes('--' + key + ': ' + value!.toLowerCase() + ';'), key).toBe(true);
  expect(css).toContain('--primary: #1c1c1e;');
});
