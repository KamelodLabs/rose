import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: 'div' | 'section' | 'article';
  tone?: 'surface' | 'raised' | 'soft' | 'accent';
  children: ReactNode;
};

const toneStyles = {
  surface: 'border-line bg-surface',
  raised: 'border-line bg-raised',
  soft: 'border-line bg-context',
  accent: 'border-chart-financial/25 bg-context',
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
    <Tag
      className={cn('rounded-container border shadow-raised', toneStyles[tone], className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}
