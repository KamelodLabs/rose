/**
 * The device a record was made on, as people say it (`iPhone · Safari`, `Android · Pixel 8 ·
 * Chrome`), read from the browser's user agent and, where the browser gives it, the phone's model
 * (DEC-033). It says what was used, not who: people come with the login (fase 0).
 */

const SYSTEMS: ReadonlyArray<readonly [RegExp, string]> = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/CrOS/, 'Chromebook'],
  [/Macintosh|Mac OS X/, 'Mac'],
  [/Windows/, 'Windows'],
  [/Linux/, 'Linux'],
];

/** Browsers in the order their tokens must be tried: Edge and Opera also say Chrome. */
const BROWSERS: ReadonlyArray<readonly [RegExp, string]> = [
  [/EdgA?\/|EdgiOS\//, 'Edge'],
  [/OPR\/|OPiOS\//, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/CriOS\/|Chrome\//, 'Chrome'],
  [/Version\/[\d.]+.*Safari\//, 'Safari'],
];

const MODEL_MAX = 40;

function firstMatch(text: string, table: ReadonlyArray<readonly [RegExp, string]>) {
  return table.find(([pattern]) => pattern.test(text))?.[1] ?? null;
}

/** A model the browser gave, trimmed to letters, digits and a few signs; `null` if none is left. */
export function cleanModel(model: string | null | undefined): string | null {
  const clean = (model ?? '')
    .replace(/[^\p{L}\p{N} ._()+-]/gu, '')
    .trim()
    .slice(0, MODEL_MAX);
  // Chrome on Android hides the model behind a single `K`.
  return clean.length > 1 ? clean : null;
}

/** `iPhone · Safari`; the model goes between them when known: `Android · Pixel 8 · Chrome`. */
export function deviceLabel(userAgent: string | null, model?: string | null): string {
  const agent = userAgent ?? '';
  const system = firstMatch(agent, SYSTEMS);
  const browser = firstMatch(agent, BROWSERS);
  const parts = [system, cleanModel(model), browser].filter((part): part is string =>
    Boolean(part),
  );
  return parts.length > 0 ? parts.join(' · ') : 'Dispositivo sin identificar';
}
