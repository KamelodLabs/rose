'use client';

import { useEffect, useImperativeHandle, useRef, type Ref, type RefObject } from 'react';
import { mountComposerGrain, RISE, type ComposerGrainHandle } from '../lib/composer-grain';

/** What the composer asks of its grain when a question is sent. */
export type GrainRelease = { release: () => void };

type ComposerGrainProps = {
  ref?: Ref<GrainRelease>;
  /** The field whose placeholder and questions the grain draws. */
  field: RefObject<HTMLTextAreaElement | null>;
  /** The toolbar's free middle, where the voice is drawn while the user dictates. */
  wave: RefObject<HTMLElement | null>;
  /** Whether the field is empty, so the hint shows. */
  empty: boolean;
  /** The placeholder, spelled in grain. */
  hint: string;
  /** While the user dictates, how loud the voice is, 0 to 1. */
  voice: (() => number) | null;
};

/**
 * Dosp's grain inside the composer (see lib/composer-grain.ts): the placeholder set in grain, a
 * sent question rising as grain and the voice while dictating. It lies under the field's text and
 * reaches above the box, for the grain to rise through. It is decoration: hidden from assistive
 * tech and the pointer, it holds still under reduced motion. Its colours are the canvas's
 * `--grain-*` in globals.css.
 */
export function ComposerGrain({ ref, field, wave, empty, hint, voice }: ComposerGrainProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const grainRef = useRef<ComposerGrainHandle | null>(null);

  useImperativeHandle(ref, () => ({ release: () => grainRef.current?.release() }), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const element = field.current;
    if (!canvas || !element) return;
    const grain = mountComposerGrain(canvas, { field: element, wave: wave.current });
    grainRef.current = grain;
    return () => {
      grain?.dispose();
      grainRef.current = null;
    };
  }, [field, wave]);

  useEffect(() => {
    grainRef.current?.setEmpty(empty);
  }, [empty]);

  useEffect(() => {
    grainRef.current?.setHint(hint);
  }, [hint]);

  useEffect(() => {
    grainRef.current?.setVoice(voice);
  }, [voice]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="composer-grain pointer-events-none absolute inset-x-0 bottom-0 block w-full"
      style={{ height: `calc(100% + ${RISE}px)` }}
    />
  );
}
