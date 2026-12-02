import { cn } from '@/shared/lib/cn';

export type StatTone = 'primary' | 'accent' | 'danger' | 'neutral';

const valueTone: Record<StatTone, string> = {
  primary: 'text-chart-physical',
  accent: 'text-chart-financial',
  danger: 'text-danger',
  neutral: 'text-ink',
};

type StatProps = {
  label: string;
  value: string;
  detail: string;
  tone?: StatTone;
  className?: string;
};

export function Stat({ label, value, detail, tone = 'neutral', className }: StatProps) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-1.5 rounded-container border border-line bg-surface p-4',
        className,
      )}
    >
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd
        className={cn(
          'numeric font-display text-[1.75rem] font-semibold leading-none',
          valueTone[tone],
        )}
      >
        {value}
      </dd>
      <dd className="text-xs leading-relaxed text-muted">{detail}</dd>
    </div>
  );
}
