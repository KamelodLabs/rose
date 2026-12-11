'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/shared/lib/cn';
import { mountEvidenceScene, type SceneHandle } from '../lib/grain-evidence';
import type { ReportDraft, SceneMode, ScenePhase } from '../lib/grain-report';

/** Photos added to the report: each new `serial` shoots `count`, even one sent as it mounts. */
export type SceneShot = { serial: number; count: number };

type EvidenceSceneProps = {
  /** `story` on the empty page, `capture` while a report is open. */
  mode: SceneMode;
  /** What the report being written says, which the obra draws. */
  draft: ReportDraft;
  phase: ScenePhase;
  shot: SceneShot | null;
  className?: string;
};

/**
 * Evidencia's grain scene, the finished obra and the marks of a report over it
 * (lib/grain-evidence.ts). It is decoration: hidden from assistive tech and from the pointer, it
 * pauses off screen and holds a still frame under reduced motion. Its colours are the canvas's
 * `--grain-*` in globals.css.
 */
export function EvidenceScene({ mode, draft, phase, shot, className }: EvidenceSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<SceneHandle | null>(null);
  // The mode it starts in; later ones reach the scene through `setMode`.
  const startMode = useRef(mode);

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
    sceneRef.current?.setDraft(draft);
  }, [draft]);

  useEffect(() => {
    sceneRef.current?.setPhase(phase);
  }, [phase]);

  useEffect(() => {
    if (shot) sceneRef.current?.shoot(shot.count);
  }, [shot]);

  return (
    <div aria-hidden="true" className={cn('pointer-events-none', className)}>
      <canvas ref={canvasRef} className="grain-evidence block h-full w-full" />
    </div>
  );
}
