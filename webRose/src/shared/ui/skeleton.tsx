import { cn } from '@/shared/lib/cn';

/** Neutral placeholder block for loading states. Hidden from assistive technology. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse rounded-control bg-raised motion-reduce:animate-none',
        className,
      )}
    />
  );
}
