'use client';

import { Button } from '@/shared/ui/button';
import type { IconName } from '@/shared/ui/icon';
import { ArmButton, Requirements, type Requirement } from '@/shared/ui/requirements';
import type { FixState } from '../hooks/use-device-stamp';
import { DeviceStamp } from './device-stamp';

type RecordBarProps = {
  /** What the device stamps on the record. */
  fix: FixState;
  device: string;
  /** What the requirements are for: `Para reportar`. */
  label: string;
  requirements: Requirement[];
  action: { label: string; icon: IconName; shortcut?: string };
  pending: boolean;
  onCancel: () => void;
};

/**
 * The foot of a form that adds a record: the device's stamp, live, on the left; what saving still
 * needs, cancelling, and the action, armed once nothing is missing, on the right.
 */
export function RecordBar({
  fix,
  device,
  label,
  requirements,
  action,
  pending,
  onCancel,
}: RecordBarProps) {
  return (
    <div className="record-bar">
      <DeviceStamp fix={fix} device={device} />
      <div className="ml-auto flex flex-wrap items-center justify-end gap-x-5 gap-y-3">
        <Requirements label={label} items={requirements} />
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" disabled={pending} onClick={onCancel}>
            Cancelar
          </Button>
          <ArmButton
            label={action.label}
            ready={requirements.every((item) => item.done)}
            pending={pending}
            icon={action.icon}
            shortcut={action.shortcut}
          />
        </div>
      </div>
    </div>
  );
}
