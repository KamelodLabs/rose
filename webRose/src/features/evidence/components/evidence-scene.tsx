'use client';

import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import { cn } from '@/shared/lib/cn';
import { mountEvidenceScene, type SceneHandle } from '../lib/grain-evidence';
import type { SceneMode } from '../lib/grain-story';

export type EvidenceSceneHandle = {
  /** Photos are dragged over the page at (`clientX`, `clientY`): the viewfinder goes after them. */
  aim: (clientX: number, clientY: number) => void;
  release: () => void;
};

/** Photos added to the report: each new `serial` shoots `count`, even one sent as it mounts. */
export type SceneShot = { serial: number; count: number };

type EvidenceSceneProps = {
  ref?: Ref<EvidenceSceneHandle>;
  /** `story` on the empty page, `capture` while a report is open. */
  mode: SceneMode;
  shot: SceneShot | null;
  className?: string;
};

/**
 * Evidencia's grain scene, the viewfinder over the half-built obra (lib/grain-evidence.ts). It is
 * decoration: hidden from assistive tech and from the pointer, it pauses off screen and holds a
 * still frame under reduced motion. Its colours are the canvas's `--grain-*` in globals.css.
 */
export function EvidenceScene({ ref, mode, shot, className }: EvidenceSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SceneHandle | null>(null);
  // The mode it starts in; later ones reach the scene through `setMode`.
  const startMode = useRef(mode);

  useImperativeHandle(
    ref,
    () => ({
      aim: (clientX, clientY) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const box = canvas.getBoundingClientRect();
        sceneRef.current?.aim(clientX - box.left, clientY - box.top);
      },
      release: () => sceneRef.current?.release(),
    }),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scene = mountEvidenceScene(canvas, startMode.current);
    sceneRef.current = scene;
    return () => {
      scene?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    sceneRef.current?.setMode(mode);
  }, [mode]);

  useEffect(() => {
    if (shot) sceneRef.current?.shoot(shot.count);
  }, [shot]);

  return (
    <div aria-hidden="true" className={cn('pointer-events-none', className)}>
      <canvas ref={canvasRef} className="grain-evidence block h-full w-full" />
    </div>
  );
}
