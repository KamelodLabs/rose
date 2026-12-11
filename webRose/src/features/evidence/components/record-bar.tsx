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
  /** Once saved, what was saved, said in place of the action: `INC-004 reportada`. */
  done?: string | null;
  onCancel: () => void;
};

/**
 * The foot of a form that adds a record: the device's stamp, live, on the left; what saving still
 * needs, cancelling, and the action, armed once nothing is missing, on the right. Saved, they give
 * way to what was saved, its check drawing itself, while the form still shows.
 */
export function RecordBar({
  fix,
  device,
  label,
  requirements,
  action,
  pending,
  done = null,
  onCancel,
}: RecordBarProps) {
  return (
    <div className="record-bar">
      <DeviceStamp fix={fix} device={device} />
      <div className="ml-auto flex flex-wrap items-center justify-end gap-x-5 gap-y-3">
        <p role="status" className={done ? 'record-done' : 'sr-only'}>
          {done ? (
            <>
              <svg viewBox="0 0 16 16" aria-hidden="true" className="record-done__mark">
                <circle cx="8" cy="8" r="6.75" pathLength={1} />
                <path d="m5 8.3 2.1 2.1 4-4.3" pathLength={1} />
              </svg>
              {done}
            </>
          ) : null}
        </p>
        {done ? null : (
          <>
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
          </>
        )}
      </div>
    </div>
  );
}
