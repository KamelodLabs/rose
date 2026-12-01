import { cn } from '@/shared/lib/cn';
import { glyphs, type GlyphName } from './glyphs';

export type IconName = GlyphName;

type IconProps = {
  name: IconName;
  size?: number;
  className?: string;
  label?: string;
  /** Plays the glyph's motion on mount instead of waiting for its control to be hovered. */
  play?: boolean;
};

/**
 * An inline glyph from glyphs.tsx, drawn in `currentColor`. Its parts move when the link or
 * button holding it is hovered or focused, and once when a navigation link becomes current.
 */
export function Icon({ name, size = 20, className, label, play }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      data-glyph={name}
      data-play={play ? '' : undefined}
      className={cn('glyph inline-block shrink-0 align-middle', className)}
    >
      {glyphs[name]}
    </svg>
  );
}
