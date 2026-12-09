import { useEffect, useState } from 'react';

/** Whether motion must be left out: asked for, or with nothing to animate on (as in tests). */
function stillMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * A figure counting up from zero to `target` as it is shown, easing out over `duration` ms. Under
 * reduced motion, and where nothing can animate, it is the target from the start.
 */
export function useCountUp(target: number, duration = 900): number {
  const [still] = useState(stillMotion);
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (still) return;
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setValue(target * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [still, target, duration]);

  return still ? target : value;
}
