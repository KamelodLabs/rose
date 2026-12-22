import type { CSSProperties } from 'react';
import { cn } from '@/shared/lib/cn';

/** Plates stacked behind each letter's face; under perspective they read as its depth. */
const DEPTH = 8;
const plates = Array.from({ length: DEPTH }, (_, index) => index + 1);

/** The word goes round the ring this many times, each copy closed by a mark. */
const COPIES = 3;
const MARK = '•';

function slotStyle(index: number): CSSProperties {
  return { '--i': index } as CSSProperties;
}

/** A plate's place in the depth: `--z` pushes it back, `--t` darkens it towards the far side. */
function plateStyle(depth: number): CSSProperties {
  return { '--z': depth, '--t': `${Math.round((depth / DEPTH) * 100)}%` } as CSSProperties;
}

type StateSignProps = {
  word: string;
  /** Plays the exit: the letters fall away, one after another. */
  leaving?: boolean;
  className?: string;
};

/**
 * Dosp's state as a brutalist sign: heavy silver capitals set on a ring round the orb, turning
 * slowly. Each letter is a face over plates pushed back in depth, so the ring is solid: the near
 * letters pass in front of the orb and the bare backs of the far ones show behind it, hidden where
 * the ball is. The letters drop into place one after another and fall away when the state ends.
 * The rules live in globals.css. It is decorative; the live region around it says the state.
 */
export function StateSign({ word, leaving = false, className }: StateSignProps) {
  const letters = [...`${word}${MARK}`.repeat(COPIES)];
  return (
    <span
      aria-hidden="true"
      data-leaving={leaving ? '' : undefined}
      className={cn('state-sign', className)}
      style={{ '--n': letters.length } as CSSProperties}
    >
      <span className="state-sign__ring">
        {letters.map((letter, index) => (
          <span key={index} className="state-sign__slot" style={slotStyle(index)}>
            <span className="state-sign__glyph">
              <span className="state-sign__face">{letter}</span>
              {plates.map((depth) => (
                <span key={depth} className="state-sign__plate" style={plateStyle(depth)}>
                  {letter}
                </span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </span>
  );
}
