import { cn } from '@/shared/lib/cn';

type ProgressTone = 'primary' | 'accent' | 'danger' | 'success';

const toneStyles: Record<ProgressTone, string> = {
  primary: 'bg-chart-physical',
  accent: 'bg-chart-financial',
  danger: 'bg-danger',
  success: 'bg-success',
};

type ProgressProps = {
  value: number;
  label: string;
  tone?: ProgressTone;
  size?: 'sm' | 'md';
  className?: string;
  showValue?: boolean;
};

export function Progress({
  value,
  label,
  tone = 'primary',
  size = 'md',
  className,
  showValue = false,
}: ProgressProps) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clamped}
        aria-valuetext={`${clamped.toFixed(1)}%`}
        className={cn(
          'w-full overflow-hidden rounded-full bg-inset',
          size === 'sm' ? 'h-1.5' : 'h-2',
        )}
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-280', toneStyles[tone])}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showValue ? (
        <span className="numeric w-12 text-right text-xs font-medium text-muted">
          {clamped.toFixed(1)}%
        </span>
      ) : null}
    </div>
  );
}
