'use client';

import { useRef, useState, type PointerEvent } from 'react';
import {
  MARK_POINTS_MAX,
  MARK_STROKES_MAX,
  pointAt,
  pointsIn,
  type MarkPoint,
  type MarkStroke,
} from '../model/photo-mark';

/**
 * The brush (DEC-035): strokes drawn with the pointer, a finger or a pen over a photo's box, each
 * point in fractions of the box, so they land on the photo at any size. A press starts a stroke and
 * the pointer stays with it until it lifts, even off the box; points closer than a few pixels to
 * the last one are left out, and a mark holds as many strokes and points as the server takes.
 */

/** How far, in CSS pixels, the pointer goes before the stroke takes another point. */
const STEP = 2.5;

type Pen = { box: DOMRect; x: number; y: number };

export type Brush = {
  strokes: MarkStroke[];
  undo: () => void;
  clear: () => void;
  /** The handlers of the surface it draws on. */
  surface: {
    onPointerDown: (event: PointerEvent<HTMLElement>) => void;
    onPointerMove: (event: PointerEvent<HTMLElement>) => void;
    onPointerUp: (event: PointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
  };
};

function pointIn(box: DOMRect, x: number, y: number): MarkPoint {
  return pointAt((x - box.left) / (box.width || 1), (y - box.top) / (box.height || 1));
}

/** The points the pointer went through since its last event, the browser's own in between. */
function passedThrough(event: PointerEvent<HTMLElement>): Array<{ x: number; y: number }> {
  const between = event.nativeEvent.getCoalescedEvents?.() ?? [];
  const points = between.length > 0 ? between : [event];
  return points.map((each) => ({ x: each.clientX, y: each.clientY }));
}

export function useBrush(): Brush {
  const [strokes, setStrokes] = useState<MarkStroke[]>([]);
  const pen = useRef<Pen | null>(null);

  const start = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (strokes.length >= MARK_STROKES_MAX || pointsIn(strokes) >= MARK_POINTS_MAX) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const box = event.currentTarget.getBoundingClientRect();
    pen.current = { box, x: event.clientX, y: event.clientY };
    const first = pointIn(box, event.clientX, event.clientY);
    setStrokes((now) => [...now, [first]]);
  };

  const move = (event: PointerEvent<HTMLElement>) => {
    const now = pen.current;
    if (!now) return;
    const added: MarkPoint[] = [];
    for (const { x, y } of passedThrough(event)) {
      if (Math.hypot(x - now.x, y - now.y) < STEP) continue;
      now.x = x;
      now.y = y;
      added.push(pointIn(now.box, x, y));
    }
    if (added.length === 0) return;
    setStrokes((all) => {
      const room = MARK_POINTS_MAX - pointsIn(all);
      const last = all.at(-1);
      if (!last || room <= 0) return all;
      return [...all.slice(0, -1), [...last, ...added.slice(0, room)]];
    });
  };

  const end = (event: PointerEvent<HTMLElement>) => {
    if (!pen.current) return;
    pen.current = null;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return {
    strokes,
    undo: () => setStrokes((all) => all.slice(0, -1)),
    clear: () => setStrokes([]),
    surface: { onPointerDown: start, onPointerMove: move, onPointerUp: end, onPointerCancel: end },
  };
}
