/** Whether motion must be left out: asked for, or with nothing to animate on (as in tests). */
export function stillMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
