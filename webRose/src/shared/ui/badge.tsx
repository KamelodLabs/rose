import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon, type IconName } from '@/shared/ui/icon';

export type BadgeTone =
  'neutral' | 'primary' | 'accent' | 'danger' | 'warning' | 'success' | 'info';

const toneStyles: Record<BadgeTone, string> = {
  neutral: 'border-line bg-raised text-muted',
  primary: 'border-line bg-context text-on-context',
  accent: 'border-line bg-raised text-chart-financial',
  danger: 'border-danger/25 bg-danger-bg text-danger',
  warning: 'border-warning/25 bg-warning-bg text-warning',
  success: 'border-success/25 bg-success-bg text-success',
  info: 'border-info/25 bg-info-bg text-info',
};

type BadgeProps = {
  children: ReactNode;
  tone?: BadgeTone;
  icon?: IconName;
  className?: string;
};

export function Badge({ children, tone = 'neutral', icon, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium leading-none',
        toneStyles[tone],
        className,
      )}
    >
      {icon ? <Icon name={icon} size={12} /> : null}
      {children}
    </span>
  );
}
