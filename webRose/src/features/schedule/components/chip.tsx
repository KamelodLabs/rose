import type { CSSProperties, ReactNode } from 'react';

type ChipProps = {
  pressed: boolean;
  /** Its place in its row: the chips pop in one after another. */
  order: number;
  title?: string;
  onClick: () => void;
  children: ReactNode;
};

/** A suggestion a click away; picked, it fills with Glacial and draws its check (globals.css). */
export function Chip({ pressed, order, title, onClick, children }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={title}
      onClick={onClick}
      className="chip"
      style={{ '--i': order } as CSSProperties}
    >
      <svg viewBox="0 0 12 12" aria-hidden="true" className="chip__check">
        <path d="m2.5 6.25 2.25 2.25 4.75-4.75" pathLength={1} />
      </svg>
      {children}
    </button>
  );
}
