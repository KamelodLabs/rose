import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon, type IconName } from '@/shared/ui/icon';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';

type StyleOptions = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
};

/**
 * Three weights, one shape: primary is the one filled action, secondary an outline over whatever
 * it sits on (never a darker box than its card), ghost only its text until the pointer comes.
 */
const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'border-transparent bg-primary text-on-primary hover:bg-primary-hover active:translate-y-px active:bg-primary-pressed',
  secondary:
    'border-line bg-transparent text-ink hover:border-control-line hover:bg-ink/8 active:translate-y-px',
  ghost: 'border-transparent bg-transparent text-muted hover:bg-raised hover:text-ink',
  danger: 'border-danger bg-transparent text-danger hover:bg-danger-bg active:translate-y-px',
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 px-3 text-[13px]',
  md: 'h-11 gap-2 px-4 text-sm',
};

function buttonStyles({ variant = 'primary', size = 'md', className }: StyleOptions): string {
  return cn(
    'inline-flex shrink-0 items-center justify-center rounded-control border font-medium transition-[background-color,border-color,color,transform,opacity] duration-180 disabled:pointer-events-none disabled:opacity-55',
    variantStyles[variant],
    sizeStyles[size],
    className,
  );
}

type ButtonContentProps = {
  children: ReactNode;
  icon?: IconName;
  iconAfter?: IconName;
};

function ButtonContent({ children, icon, iconAfter }: ButtonContentProps) {
  return (
    <>
      {icon ? <Icon name={icon} size={16} /> : null}
      <span>{children}</span>
      {iconAfter ? <Icon name={iconAfter} size={16} /> : null}
    </>
  );
}

type ButtonProps = ButtonContentProps & StyleOptions & ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({
  children,
  icon,
  iconAfter,
  variant,
  size,
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button type={type} className={buttonStyles({ variant, size, className })} {...rest}>
      <ButtonContent icon={icon} iconAfter={iconAfter}>
        {children}
      </ButtonContent>
    </button>
  );
}

type ButtonLinkProps = ButtonContentProps &
  StyleOptions &
  AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

export function ButtonLink({
  children,
  icon,
  iconAfter,
  variant,
  size,
  className,
  ...rest
}: ButtonLinkProps) {
  return (
    <a className={buttonStyles({ variant, size, className })} {...rest}>
      <ButtonContent icon={icon} iconAfter={iconAfter}>
        {children}
      </ButtonContent>
    </a>
  );
}
