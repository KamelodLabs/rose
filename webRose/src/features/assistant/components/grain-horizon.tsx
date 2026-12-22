'use client';

import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { cn } from '@/shared/lib/cn';
import { mountHorizon, type HorizonHandle } from '../lib/grain-horizon';

export type { HorizonHandle } from '../lib/grain-horizon';

type GrainHorizonProps = {
  /** For the conversation to tell it a key was typed or a question sent. */
  ref?: Ref<HorizonHandle>;
  /** Places the horizon; the canvas fills the box it is given. */
  className?: string;
};

/**
 * A horizon of grain in the palette's three anchors (see lib/grain-horizon.ts), under the composer.
 * It is decoration: hidden from assistive tech and from the pointer, it pauses off screen and holds
 * still under reduced motion. Its colours are the canvas's `--grain-*` in globals.css.
 */
export function GrainHorizon({ ref, className }: GrainHorizonProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const horizonRef = useRef<ReturnType<typeof mountHorizon>>(null);

  useImperativeHandle(
    ref,
    () => ({
      stir: () => horizonRef.current?.stir(),
      surge: () => horizonRef.current?.surge(),
    }),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const horizon = mountHorizon(canvas);
    horizonRef.current = horizon;
    return () => {
      horizon?.dispose();
      horizonRef.current = null;
    };
  }, []);

  return (
    <div aria-hidden="true" className={cn('pointer-events-none', className)}>
      <canvas ref={canvasRef} className="grain-horizon block h-full w-full" />
    </div>
  );
}
