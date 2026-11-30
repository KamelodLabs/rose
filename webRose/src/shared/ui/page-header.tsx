import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type PageHeaderProps = {
  title: string;
  description: string;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
};

export function PageHeader({ title, description, meta, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-col gap-5 border-b border-line pb-6 lg:flex-row lg:items-end lg:justify-between',
        className,
      )}
    >
      <div className="max-w-3xl">
        {meta ? <div className="mb-2 text-xs font-medium text-muted">{meta}</div> : null}
        <h1 className="text-[2rem] font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[2.4rem]">
          {title}
        </h1>
        <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-muted sm:text-base">
          {description}
        </p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
