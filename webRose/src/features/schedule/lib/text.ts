/** A cell's text for matching: without accents, its spaces tidied, in lower case; '' if not text. */
export function normalized(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
}
