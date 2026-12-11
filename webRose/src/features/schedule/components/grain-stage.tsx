'use client';

import { useEffect, useEffectEvent, useImperativeHandle, useRef, type Ref } from 'react';
import { cn } from '@/shared/lib/cn';
import { mountGrainGantt, type StageHandle, type StageRow } from '../lib/grain-gantt';

export type GrainStageHandle = Pick<StageHandle, 'gather' | 'release' | 'read' | 'rest'>;

type GrainStageProps = {
  /** For the upload to tell it a file is over it, dropped or being read. */
  ref?: Ref<GrainStageHandle>;
  /** Bars to settle into once a file is read; `onSettled` follows when they are there. */
  settleTo: StageRow[] | null;
  onSettled: () => void;
  className?: string;
};

/**
 * The grain Gantt of the upload's first step (see lib/grain-gantt.ts). It is decoration: hidden
 * from assistive tech and from the pointer, it pauses off screen and holds still under reduced
 * motion, where it settles at once. Its colours are the canvas's `--grain-*` in globals.css.
 */
export function GrainStage({ ref, settleTo, onSettled, className }: GrainStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<ReturnType<typeof mountGrainGantt>>(null);
  const settled = useEffectEvent(onSettled);

  useImperativeHandle(
    ref,
    () => ({
      gather: (x, y) => stageRef.current?.gather(x, y),
      release: () => stageRef.current?.release(),
      read: () => stageRef.current?.read(),
      rest: () => stageRef.current?.rest(),
    }),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const stage = mountGrainGantt(canvas);
    stageRef.current = stage;
    return () => {
      stage?.dispose();
      stageRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!settleTo) return;
    const stage = stageRef.current;
    if (stage) stage.settle(settleTo, () => settled());
    else settled();
  }, [settleTo]);

  return (
    <div aria-hidden="true" className={cn('pointer-events-none', className)}>
      <canvas ref={canvasRef} className="grain-gantt block h-full w-full" />
    </div>
  );
}
