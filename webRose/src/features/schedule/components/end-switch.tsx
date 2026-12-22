import type { CSSProperties } from 'react';
import type { DateEnd, DateEnds } from './date-summary';

const ENDS: DateEnd[] = ['start', 'end'];

/** What each end is called over the month, as its page is called beside it. */
const WORDS: Record<DateEnd, string> = { start: 'Inicio', end: 'Fin' };

/** An end's mark as the month draws it: a disc for the end a day picked sets, a ring otherwise. */
function Mark() {
  return <span aria-hidden="true" className="end-switch__mark" />;
}

type EndSwitchProps = {
  /** The end a day picked on the month sets, and handing it the other; `null`: the start alone. */
  ends: Pick<DateEnds, 'editing' | 'onEditing'> | null;
};

/**
 * Over the month, what a day picked on it sets. With both ends, a switch: a lens slides under the
 * end in hand, its mark a Glacial disc like the day it holds in the month, the other's a ring like
 * the month's. With the start alone, its name over the month, said to assistive tech by the month.
 */
export function EndSwitch({ ends }: EndSwitchProps) {
  if (!ends) {
    return (
      <p aria-hidden="true" className="end-label">
        <Mark />
        Fecha de inicio
      </p>
    );
  }
  return (
    <div
      role="group"
      aria-label="Qué fecha eliges"
      className="end-switch"
      style={{ '--at': ENDS.indexOf(ends.editing) } as CSSProperties}
    >
      <span aria-hidden="true" className="end-switch__lens" />
      {ENDS.map((end) => (
        <button
          key={end}
          type="button"
          aria-pressed={ends.editing === end}
          onClick={() => ends.onEditing(end)}
          className="end-switch__option"
        >
          <Mark />
          {WORDS[end]}
        </button>
      ))}
    </div>
  );
}
