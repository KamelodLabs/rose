'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import {
  clampPlace,
  cssTimeMs,
  DRAG_THRESHOLD,
  dragPlace,
  KEY_STEP,
  parsePlace,
} from '../lib/notch';

/** Where the notch was left, kept for the next page and the next visit. */
export const PLACE_KEY = 'duspine.dosp-notch.place';

/** The fold's length when the stylesheet does not give it (`--notch-fold-time`, globals.css). */
const FOLD_MS = 500;

const KEY_MOVES: Record<string, number> = { ArrowUp: -KEY_STEP, ArrowDown: KEY_STEP };

type Gesture = {
  pointerId: number;
  startY: number;
  start: number;
  /** The length of the notch's way along the edge, in CSS pixels, as the press began. */
  length: number;
  dragging: boolean;
};

function readPlace(): number | null {
  try {
    return parsePlace(window.localStorage.getItem(PLACE_KEY));
  } catch {
    return null;
  }
}

function keepPlace(place: number) {
  try {
    window.localStorage.setItem(PLACE_KEY, String(place));
  } catch {
    // Without storage the notch still moves; it is only not remembered.
  }
}

function foldMs(root: HTMLElement | null): number {
  if (!root) return FOLD_MS;
  return cssTimeMs(getComputedStyle(root).getPropertyValue('--notch-fold-time')) ?? FOLD_MS;
}

/** The wait while the black folds back into the notch: `shut` starts it as the window shuts. */
function useFoldWait(rootRef: RefObject<HTMLElement | null>) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function shut() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
    }, foldMs(rootRef.current));
  }

  return { folding: () => timer.current !== null, shut };
}

type NotchDragRefs = {
  rootRef: RefObject<HTMLElement | null>;
  /** The notch's way along the edge (`.dosp-notch__track`), measured as a press begins. */
  trackRef: RefObject<HTMLElement | null>;
  /** Places the letters of the name again once the notch has moved. */
  remeasureRef: RefObject<() => void>;
};

/**
 * Lets the shut notch slide up and down the edge, by pointer or with the arrow keys, and keeps it
 * where it is left. Its place is a share of its way (`--notch-at`, 0 at the top, 1 at the bottom),
 * so it holds whatever the screen's height. During a drag it follows the pointer with no transition
 * (`data-dragging`); a press that never travels DRAG_THRESHOLD is a plain click. Once the window
 * shuts, no drag starts until the black has folded back into the notch, so the fold is never cut.
 */
export function useNotchDrag({ rootRef, trackRef, remeasureRef }: NotchDragRefs) {
  const place = useRef(0.5);
  const gesture = useRef<Gesture | null>(null);
  const dragged = useRef(false);
  const fold = useFoldWait(rootRef);

  // Before the name is measured and the notch shows, so it appears where it was left.
  useLayoutEffect(() => {
    const kept = readPlace();
    if (kept === null) return;
    place.current = kept;
    rootRef.current?.style.setProperty('--notch-at', String(kept));
  }, [rootRef]);

  function moveTo(next: number) {
    place.current = next;
    rootRef.current?.style.setProperty('--notch-at', String(next));
    remeasureRef.current();
  }

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    dragged.current = false;
    if (event.button !== 0 || fold.folding()) return;
    gesture.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      start: place.current,
      length: trackRef.current?.getBoundingClientRect().height ?? 0,
      dragging: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const dy = event.clientY - current.startY;
    if (!current.dragging && Math.abs(dy) < DRAG_THRESHOLD) return;
    if (!current.dragging) {
      current.dragging = true;
      rootRef.current?.setAttribute('data-dragging', '');
    }
    moveTo(dragPlace(current.start, dy, current.length));
  }

  function onPointerEnd(event: PointerEvent<HTMLElement>) {
    const current = gesture.current;
    if (!current || current.pointerId !== event.pointerId) return;
    gesture.current = null;
    if (!current.dragging) return;
    dragged.current = true;
    rootRef.current?.removeAttribute('data-dragging');
    keepPlace(place.current);
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    dragged.current = false;
    const step = KEY_MOVES[event.key];
    if (step === undefined) return;
    event.preventDefault();
    moveTo(clampPlace(place.current + step));
    keepPlace(place.current);
  }

  /** Whether a click on the tab opens the window: every click but the one that ends a drag. */
  function claimClick(): boolean {
    const afterDrag = dragged.current;
    dragged.current = false;
    return !afterDrag;
  }

  return {
    tabProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onKeyDown,
    },
    claimClick,
    /** Call as the window shuts: until the black has folded back into the notch, no drag starts. */
    shut: fold.shut,
  };
}
