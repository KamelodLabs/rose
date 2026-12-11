/** Formats a percentage with one decimal: `63.7%`. */
export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

/** Formats a signed difference in percentage points: `+2.5 pp`, `-3.5 pp`. */
export function formatPoints(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)} pp`;
}
