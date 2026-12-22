'use client';

import Image from 'next/image';
import type { CSSProperties, ReactNode } from 'react';
import { photoUrl } from '../lib/photo-url';
import type { IssuePhoto, MarkedNote } from '../model/issue';
import {
  cropOf,
  framing,
  pathOf,
  pinOf,
  UNITS,
  type MarkInk,
  type MarkPoint,
  type MarkStroke,
} from '../model/photo-mark';

/**
 * Marks drawn on a photo (DEC-035), wherever the photo shows: the inspector, the detail's stage, a
 * tile or a note's thumbnail. The strokes go on an SVG laid exactly over the photo, a thousand
 * units tall and as wide as the photo's shape, each in its ink over a dark halo so it reads on any
 * photo; the SVG learns how many of its units make a pixel (`--unit`), so a stroke keeps its width
 * at any size, and each stroke draws itself as it comes. Pins stand at a mark's top right corner as
 * HTML, so they never stretch.
 */

/** How a mark looks: at rest, just saved, picked among others, behind another, or being drawn. */
export type MarkLook = 'rest' | 'fresh' | 'focus' | 'dim' | 'live';

/** Sets `--unit` on the drawing: how many of its units a CSS pixel takes, as it is laid out. */
function measure(svg: SVGSVGElement | null) {
  if (!svg || typeof ResizeObserver === 'undefined') return;
  const observer = new ResizeObserver(([entry]) => {
    const height = entry?.contentRect.height ?? 0;
    if (height > 0) svg.style.setProperty('--unit', (UNITS / height).toFixed(3));
  });
  observer.observe(svg);
  return () => observer.disconnect();
}

type StrokesProps = {
  strokes: readonly MarkStroke[];
  ink: MarkInk;
  aspect: number;
  look?: MarkLook;
};

/** A mark's strokes in its ink, each over its halo. */
export function MarkStrokes({ strokes, ink, aspect, look = 'rest' }: StrokesProps) {
  return (
    <g className="mark" data-ink={ink} data-look={look}>
      {strokes.map((stroke, index) => {
        const d = pathOf(stroke, aspect);
        return (
          <g
            key={index}
            data-dot={stroke.length === 1 ? '' : undefined}
            style={{ '--i': index } as CSSProperties}
          >
            <path d={d} pathLength={1} className="mark__halo" />
            <path d={d} pathLength={1} className="mark__ink" />
          </g>
        );
      })}
    </g>
  );
}

/** The SVG laid over a photo's own box, in its shape. */
export function MarkDrawing({ aspect, children }: { aspect: number; children: ReactNode }) {
  return (
    <svg
      ref={measure}
      viewBox={`0 0 ${Math.round(aspect * UNITS)} ${UNITS}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="marks"
    >
      {children}
    </svg>
  );
}

/** Where a pin stands on its photo's box. */
function pinPlace([x, y]: MarkPoint, order: number): CSSProperties {
  return { left: `${x * 100}%`, top: `${y * 100}%`, '--i': order } as CSSProperties;
}

/** What a mark's pin says to assistive technology: its number and the first line of its note. */
function pinLabel(marked: MarkedNote): string {
  const [line = ''] = (marked.note.note ?? '').split('\n');
  return `Marca ${marked.number}: ${line.replace(/^(#|-|>|\d+\.) /, '')}`;
}

type PinProps = {
  marked: MarkedNote;
  look?: MarkLook;
  order: number;
  /** A pin that answers a press: it says what its note says. */
  onPick?: (marked: MarkedNote) => void;
  picked?: boolean;
};

/** A mark's number on its pin, in its ink, at the top right corner of its strokes. */
export function MarkPin({ marked, look = 'rest', order, onPick, picked }: PinProps) {
  const place = pinPlace(pinOf(marked.mark.strokes), order);
  if (!onPick) {
    return (
      <span
        aria-hidden="true"
        className="mark-pin numeric"
        data-ink={marked.mark.ink}
        data-look={look}
        style={place}
      >
        {marked.number}
      </span>
    );
  }
  return (
    <button
      type="button"
      aria-label={pinLabel(marked)}
      aria-expanded={picked}
      onClick={(event) => {
        event.stopPropagation();
        onPick(marked);
      }}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      className="mark-pin numeric"
      data-ink={marked.mark.ink}
      data-look={look}
      style={place}
    >
      {marked.number}
    </button>
  );
}

/** The pin of a mark still being drawn: the number it will take, where its pin will stand. */
export function LivePin({
  strokes,
  ink,
  number,
}: {
  strokes: readonly MarkStroke[];
  ink: MarkInk;
  number: number;
}) {
  if (strokes.length === 0) return null;
  return (
    <span
      aria-hidden="true"
      className="mark-pin numeric"
      data-ink={ink}
      data-look="live"
      style={pinPlace(pinOf(strokes), 0)}
    >
      {number}
    </span>
  );
}

type LayerProps = {
  marks: readonly MarkedNote[];
  aspect: number;
  /** How the photo sits in the box the layer covers: whole, cropped to fill, or the box itself. */
  fit: 'contain' | 'cover' | 'fill';
  /** Pins on the marks: mute ones, or ones that answer a press. */
  pins?: 'mute' | ((marked: MarkedNote) => void);
  picked?: string | null;
  lookOf?: (marked: MarkedNote) => MarkLook;
  /** Strokes being drawn, drawn over the others. */
  live?: ReactNode;
  /** What goes over the strokes: a live pin, the brush's surface, a note opened from its pin. */
  children?: ReactNode;
};

/** The marks of a photo over it: their strokes, and their pins if asked. */
export function MarkLayer({
  marks,
  aspect,
  fit,
  pins,
  picked = null,
  lookOf,
  live,
  children,
}: LayerProps) {
  const onPick = typeof pins === 'function' ? pins : undefined;
  return (
    <div className="mark-box" data-fit={fit} style={{ '--aspect': aspect } as CSSProperties}>
      <MarkDrawing aspect={aspect}>
        {marks.map((marked) => (
          <MarkStrokes
            key={marked.note.id}
            strokes={marked.mark.strokes}
            ink={marked.mark.ink}
            aspect={aspect}
            look={lookOf?.(marked)}
          />
        ))}
        {live}
      </MarkDrawing>
      {pins
        ? marks.map((marked, order) => (
            <MarkPin
              key={marked.note.id}
              marked={marked}
              look={lookOf?.(marked)}
              order={order}
              onPick={onPick}
              picked={picked === marked.note.id}
            />
          ))
        : null}
      {children}
    </div>
  );
}

/** The shape of a note's thumbnail, as the photos' tiles: 4:3. */
export const CROP_SHAPE = 4 / 3;

/**
 * A crop as `data-crop` says it to the inspector's flight, which grows it into the whole photo:
 * its left, top, right and bottom in fractions of the photo.
 */
export function cropData(marked: MarkedNote): string {
  const crop = cropOf(marked.mark, CROP_SHAPE);
  return [crop.left, crop.top, crop.right, crop.bottom].map((value) => value.toFixed(4)).join(' ');
}

/**
 * A note's thumbnail: the part of the photo round its mark, with the mark drawn on it; the small
 * copy first, the whole photo over it once it loads, sharp at any zoom.
 */
export function MarkCrop({ photo, marked }: { photo: IssuePhoto; marked: MarkedNote }) {
  const place = framing(cropOf(marked.mark, CROP_SHAPE));
  return (
    <span className="mark-crop">
      <span className="mark-crop__photo" style={place}>
        <Image src={photoUrl(photo, true)} alt="" fill unoptimized sizes="160px" />
        <Image
          src={photoUrl(photo)}
          alt=""
          fill
          unoptimized
          sizes="640px"
          className="mark-crop__whole"
        />
        <MarkDrawing aspect={marked.mark.aspect}>
          <MarkStrokes
            strokes={marked.mark.strokes}
            ink={marked.mark.ink}
            aspect={marked.mark.aspect}
          />
        </MarkDrawing>
      </span>
    </span>
  );
}
