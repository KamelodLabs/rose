import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon, type IconName } from '@/shared/ui/icon';

type EmptyStateProps = {
  icon?: IconName;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  icon = 'info',
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-3 rounded-container border border-dashed border-line bg-raised/60 p-5',
        className,
      )}
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-control bg-surface text-muted">
        <Icon name={icon} size={18} />
      </span>
      <div>
        <h3 className="text-sm font-semibold text-ink">{title}</h3>
        <p className="mt-1 max-w-[52ch] text-xs leading-relaxed text-muted">{description}</p>
      </div>
      {action}
    </div>
  );
}
