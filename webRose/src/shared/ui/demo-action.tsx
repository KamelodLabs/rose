'use client';

import { useId, useState } from 'react';
import { Button, type ButtonSize, type ButtonVariant } from '@/shared/ui/button';
import type { IconName } from '@/shared/ui/icon';

type DemoActionProps = {
  label: string;
  message?: string;
  icon?: IconName;
  iconAfter?: IconName;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
};

export function DemoAction({
  label,
  message = 'Acción de demostración. La operación real se habilita al conectar apiRose.',
  icon,
  iconAfter,
  variant = 'secondary',
  size = 'md',
  className,
}: DemoActionProps) {
  const [open, setOpen] = useState(false);
  const messageId = useId();

  return (
    <div className={className}>
      <Button
        variant={variant}
        size={size}
        icon={icon}
        iconAfter={iconAfter}
        aria-expanded={open}
        aria-controls={messageId}
        onClick={() => setOpen((current) => !current)}
      >
        {label}
      </Button>
      {open ? (
        <p
          id={messageId}
          role="status"
          className="mt-2 max-w-[42ch] text-xs leading-relaxed text-muted"
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
