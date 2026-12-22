'use client';

import { useState } from 'react';
import type { MarkInk } from '../model/photo-mark';
import { useBrush, type Brush } from './use-brush';

/**
 * The inspector's brush in hand (DEC-035): whether a mark is being drawn, its ink and strokes,
 * whether the marks already left show, the one just saved (which draws itself as it lands) and the
 * one the inspector was opened on, which stands out among the others on its photo.
 */

/** How the inspector is asked to open: with the brush in hand, or on one mark of a note. */
export type InspectIntent = { marking?: boolean; focus?: string };

export type Marking = {
  marking: boolean;
  /** The brush in hand with strokes drawn: the photo in view is held until they are saved or undone. */
  inking: boolean;
  ink: MarkInk;
  brush: Brush;
  /** Whether the marks left show over the photos. */
  shown: boolean;
  /** The note whose mark was just saved. */
  fresh: string | null;
  /** The note whose mark the inspector was opened on. */
  focus: string | null;
  setInk: (ink: MarkInk) => void;
  start: () => void;
  stop: () => void;
  toggle: () => void;
  toggleShown: () => void;
  saved: (record: string) => void;
};

export function useMarking(intent: InspectIntent | undefined): Marking {
  const [marking, setMarking] = useState(intent?.marking === true);
  const [ink, setInk] = useState<MarkInk>('racing');
  const [shown, setShown] = useState(true);
  const [fresh, setFresh] = useState<string | null>(null);
  const [focus, setFocus] = useState(intent?.focus ?? null);
  const brush = useBrush();
  const start = () => {
    setMarking(true);
    setShown(true);
    setFocus(null);
  };
  const stop = () => {
    setMarking(false);
    brush.clear();
  };
  return {
    marking,
    inking: marking && brush.strokes.length > 0,
    ink,
    brush,
    shown,
    fresh,
    focus,
    setInk,
    start,
    stop,
    toggle: () => (marking ? stop() : start()),
    toggleShown: () => setShown((now) => !now),
    saved: (record) => {
      stop();
      setShown(true);
      setFresh(record);
    },
  };
}
