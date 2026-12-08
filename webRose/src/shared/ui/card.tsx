import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'article';
  tone?: 'surface' | 'raised' | 'soft' | 'accent';
  children: ReactNode;
};

// `panel` (globals.css) is the default card: white on light, raised graphite on the dark modules.
const toneStyles = {
  surface: 'panel',
  raised: 'border-line bg-raised shadow-raised',
  soft: 'border-line bg-context shadow-raised',
  accent: 'border-chart-financial/25 bg-context shadow-raised',
};

export function Card({
  as = 'section',
  tone = 'surface',
  className,
  children,
  ...rest
}: CardProps) {
  const Tag = as;
  return (
    <Tag className={cn('rounded-container border', toneStyles[tone], className)} {...rest}>
      {children}
    </Tag>
  );
}
