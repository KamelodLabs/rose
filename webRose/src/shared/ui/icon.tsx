import type { CSSProperties } from 'react';
import { cn } from '@/shared/lib/cn';

export const iconNames = [
  'dashboard',
  'layers',
  'file-text',
  'folder',
  'bell',
  'workflow',
  'search',
  'menu',
  'x',
  'chevron-down',
  'arrow-right',
  'circle-check',
  'alert-triangle',
  'info',
  'clock',
  'refresh-cw',
  'download',
  'upload',
  'plus',
  'pencil',
  'shield-check',
  'wifi-off',
  'user',
  'users',
  'image',
  'chart-line',
  'table',
  'filter',
  'settings',
] as const;

export type IconName = (typeof iconNames)[number];

type IconProps = {
  name: IconName;
  size?: number;
  className?: string;
  label?: string;
};

export function Icon({ name, size = 20, className, label }: IconProps) {
  const style: CSSProperties = {
    width: size,
    height: size,
    maskImage: `url('/icons/${name}.svg')`,
    WebkitMaskImage: `url('/icons/${name}.svg')`,
    maskRepeat: 'no-repeat',
    WebkitMaskRepeat: 'no-repeat',
    maskPosition: 'center',
    WebkitMaskPosition: 'center',
    maskSize: 'contain',
    WebkitMaskSize: 'contain',
  };

  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('inline-block shrink-0 bg-current align-middle', className)}
      style={style}
    />
  );
}
