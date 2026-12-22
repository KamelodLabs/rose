'use client';

import { useNow, type FixState } from '../hooks/use-device-stamp';
import { formatClock, formatFix } from '../model/format';

function whereText(fix: FixState): string {
  if (fix.kind === 'asking') return 'Buscando ubicación';
  if (fix.kind === 'off') return fix.reason;
  return formatFix(fix.fix);
}

type DeviceStampProps = { fix: FixState; device: string };

/**
 * What the record will carry from the device, live while it is made (DEC-033): where it is, its
 * grain breathing while the browser looks and Glacial once it has it; the device; the hour.
 */
export function DeviceStamp({ fix, device }: DeviceStampProps) {
  const now = useNow();
  return (
    <p className="stamp" data-fix={fix.kind}>
      <span aria-hidden="true" className="stamp__dot" />
      <span className="stamp__where">{whereText(fix)}</span>
      <span aria-hidden="true">·</span>
      <span>{device}</span>
      <span aria-hidden="true">·</span>
      <time dateTime={now.toISOString()} className="numeric">
        {formatClock(now)}
      </time>
    </p>
  );
}
