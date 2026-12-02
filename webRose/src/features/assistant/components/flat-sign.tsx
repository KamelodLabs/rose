import type { CSSProperties } from 'react';
import { cn } from '@/shared/lib/cn';

/**
 * The sign's rows, top to bottom: the word in brushed steel between two outlined echoes of it.
 * `weight` is how much of the ball's press a row takes: the steel row behind it takes all of it,
 * the outline above less, and the one below nearly all, so the rows never run into each other.
 */
export const ROWS = [
  { kind: 'echo', weight: 0.45 },
  { kind: 'solid', weight: 1 },
  { kind: 'echo', weight: 0.92 },
] as const;

/**
 * The sign's type in CSS pixels: Source Code Pro at 42px, a letter's advance (its 0.6em less the
 * tight tracking) and the pitch of the rows.
 */
const ADVANCE = 0.56 * 42;
export const ROW_PITCH = 0.78 * 42;

/**
 * Where the steel row rests, in CSS pixels below the middle of the orb's box, so that it runs
 * behind the resting ball; and the width of the bell the ball presses into the sign, in pixels
 * either side of its middle.
 */
export const STEEL_Y = 6;
export const DIP_WIDTH = 70;

/**
 * Where the sign starts to give: once the ball's bottom sinks past this line, a little below the
 * steel row's baseline, the sign sinks with it, its deepest letters still hidden behind the ball.
 */
const GIVE_LINE = STEEL_Y + 20;

/** How far a ball whose bottom is `bottom` pixels below the middle presses the sign down. */
export function pressOf(bottom: number): number {
  return Math.max(0, bottom - GIVE_LINE);
}

/**
 * How much of the press a letter `x` pixels from the middle of a row of `weight` takes (`bell`), and
 * the slope of the row there for each pixel of press (`lean`).
 */
export function sagAt(x: number, weight: number): { bell: number; lean: number } {
  const bell = weight * Math.exp(-((x / DIP_WIDTH) ** 2));
  return { bell, lean: ((-2 * x) / DIP_WIDTH ** 2) * bell };
}

function letterStyle(column: number, count: number, weight: number): CSSProperties {
  const { bell, lean } = sagAt((column - (count - 1) / 2) * ADVANCE, weight);
  return { '--c': column, '--bell': bell.toFixed(4), '--lean': lean.toFixed(5) } as CSSProperties;
}

type FlatSignProps = {
  word: string;
  /**
   * Where the ball's bottom rests, in CSS pixels below the middle of the orb's box, until the stage
   * says where it is on each frame (`--orb-bottom`).
   */
  rest: number;
  /** Plays the exit: the letters fall away, one after another. */
  leaving?: boolean;
  className?: string;
};

/**
 * Dosp's state as a flat brutalist sign on the wall behind the orb, like a poster: the word in
 * heavy brushed-steel capitals between two outlined echoes of it. The ball floats in front of the
 * steel row, hiding the middle of the word, and its weight sinks the sign into a well: every letter
 * sinks and leans along a bell centred on the ball, by as much as the ball's bottom sinks past the
 * line where the sign gives, so the word bends down into the ball from either side and follows it
 * as it drops and floats. The ball throws its shadow on the sign (grain-sphere.ts) and the steel
 * row casts its own on the page. Like the ring signs, the letters drop into place one after another
 * and fall away when the state ends. The rules live in globals.css. It is decorative; the live
 * region around it says the state.
 */
export function FlatSign({ word, rest, leaving = false, className }: FlatSignProps) {
  const letters = [...word];
  const place = { '--steel-y': STEEL_Y, '--give-line': GIVE_LINE, '--orb-rest': rest };
  return (
    <span
      aria-hidden="true"
      data-leaving={leaving ? '' : undefined}
      className={cn('flat-sign', className)}
      style={place as CSSProperties}
    >
      {ROWS.map(({ kind, weight }, row) => (
        <span
          key={row}
          data-row={kind}
          className="flat-sign__row"
          style={{ '--r': row } as CSSProperties}
        >
          {letters.map((letter, column) => (
            <span
              key={column}
              className="flat-sign__letter"
              style={letterStyle(column, letters.length, weight)}
            >
              {letter}
            </span>
          ))}
        </span>
      ))}
    </span>
  );
}
