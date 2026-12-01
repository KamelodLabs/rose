import { isOpen, type Alert } from '../model/alert';

/** Open-alert count for a navigation link; renders nothing once every alert is resolved. */
export function AlertCount({ alerts }: { alerts: Alert[] }) {
  const count = alerts.filter(isOpen).length;
  if (count === 0) return null;
  return (
    <>
      <span
        aria-hidden="true"
        className="numeric flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-none text-canvas"
      >
        {count}
      </span>
      <span className="sr-only">, {count} abiertas</span>
    </>
  );
}
