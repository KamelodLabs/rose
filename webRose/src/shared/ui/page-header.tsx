import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type PageHeaderProps = {
  /** The page's name. The top bar shows the module beside the project, so it is read, not drawn. */
  title: string;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

/**
 * A module's opening: its `h1` for assistive technology and, when there is something to say or
 * do, one compact row with the page's status on the left and its actions on the right.
 */
export function PageHeader({ title, meta, actions, className }: PageHeaderProps) {
  if (!meta && !actions) return <h1 className="sr-only">{title}</h1>;
  return (
    <header className={cn('flex min-h-9 flex-wrap items-center gap-x-4 gap-y-2', className)}>
      <h1 className="sr-only">{title}</h1>
      {meta ? <div className="text-xs font-medium text-muted">{meta}</div> : null}
      {actions ? <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
