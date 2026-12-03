import { primaryNavigation } from '@/shared/config/navigation';
import type { AgentReply } from '../model/conversation';

/**
 * Where the pieces of Dosp's name stand down the shut notch: the centre of each, D, orb, s and p, in
 * CSS pixels from the notch's own centre. The orb, Dosp itself, is the largest, so the letters
 * leave it room; the gaps between their inks come out even (Space Grotesk 600 at 16px).
 */
export const STACK_AT = [-28, -8.5, 9, 25];

/** A box on the page, as `getBoundingClientRect()` gives it. */
type Box = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

type Offset = { x: number; y: number };

/**
 * Where each piece of Dosp's name stands while the notch is shut, as an offset from its place in
 * the open window's header: one above the other down the middle of the notch, at `at` from the
 * notch's own centre.
 */
export function stackOffsets(slots: Box[], notch: Box, at = STACK_AT): Offset[] {
  const centreX = notch.left + notch.width / 2;
  const centreY = notch.top + notch.height / 2;
  return slots.map((slot, index) => ({
    x: centreX - (slot.left + slot.width / 2),
    y: centreY + (at[index] ?? 0) - (slot.top + slot.height / 2),
  }));
}

/** The module a page belongs to, by the navigation's name for it; none for the home. */
export function moduleName(pathname: string): string | undefined {
  return primaryNavigation.find((item) => item.href !== '/' && pathname.startsWith(item.href))
    ?.label;
}

/**
 * The prepared questions the notch offers: those not asked yet, the ones whose answer leads to the
 * page in view first.
 */
export function notchSuggestions(
  replies: AgentReply[],
  pathname: string,
  asked: ReadonlySet<string>,
  limit = 3,
): AgentReply[] {
  const open = replies.filter((reply) => !asked.has(reply.prompt));
  const here = (reply: AgentReply) => Boolean(reply.link && pathname.startsWith(reply.link.href));
  return [...open.filter(here), ...open.filter((reply) => !here(reply))].slice(0, limit);
}
