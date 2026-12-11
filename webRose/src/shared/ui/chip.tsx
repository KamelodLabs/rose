import type { CSSProperties, ReactNode } from 'react';

type ChipProps = {
  pressed: boolean;
  /** Its place in its row: the chips pop in one after another. */
  order: number;
  title?: string;
  /** `critical` for what is critical, such as a critical priority: it carries a Racing dot. */
  tone?: 'critical';
  onClick: () => void;
  children: ReactNode;
};

/**
 * A suggestion a click away; picked, it fills with Glacial and draws its check (globals.css). A
 * critical one carries a Racing dot before its label.
 */
export function Chip({ pressed, order, title, tone, onClick, children }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={title}
      data-tone={tone}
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
