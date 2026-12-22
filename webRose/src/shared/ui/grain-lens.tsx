'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import type { LensPath } from './grain-reading';
import { mountSphere } from './grain-sphere';

type GrainLensProps = {
  /**
   * The orb it lies over: its diameter in CSS pixels, so the two line up. `halo` is how far the
   * canvas reaches round it, in ball radii; it must leave room for the magnifier's whole path.
   */
  size: number;
  halo: number;
  path: LensPath;
  className?: string;
  /**
   * What the glass magnifies, laid over the orb's box. Each frame the lens sets `--lens-x`,
   * `--lens-y` and `--glass` on its box, in pixels, for it to follow the glass.
   */
  children?: ReactNode;
};

/**
 * Dosp's magnifier in the orb's grain, on a canvas of its own centred over an orb of the same size,
 * so it can sit in front of what the orb's stage shows. It sways along `path` on the
 * page's clock; its glass is clear. Without WebGL it draws nothing.
 */
export function GrainLens({ size, halo, path, className, children }: GrainLensProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [x, y] = path.at;
  const { sway, size: lensSize } = path;
  const depth = path.dip?.depth ?? 0;
  const width = path.dip?.width ?? 1;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const lens = mountSphere(canvas, {
      size,
      still: false,
      halo,
      lens: { at: [x, y], sway, size: lensSize, dip: { depth, width } },
    });
    lens?.setState('reading');
    return () => lens?.dispose();
  }, [size, halo, x, y, sway, lensSize, depth, width]);

  return (
    <span
      aria-hidden="true"
      className={cn('grain-lens relative block', className)}
      style={{ width: size, height: size }}
    >
      {children}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2"
        style={{ width: size * halo, height: size * halo }}
      />
    </span>
  );
}
