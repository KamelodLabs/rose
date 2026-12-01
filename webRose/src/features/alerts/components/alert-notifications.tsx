import Link from 'next/link';
import { Badge } from '@/shared/ui/badge';
import { Icon } from '@/shared/ui/icon';
import { isOpen, severityLabel, type Alert } from '../model/alert';

const MAX_ITEMS = 3;

/**
 * Open alerts as quiet text with a bell, for the top bar; its menu drops below, aligned to the
 * right. The bell swings once on arrival and carries a dot while something is open. Small screens
 * show the count alone and open the menu across the screen, under the 64px bar.
 */
export function AlertNotifications({ alerts }: { alerts: Alert[] }) {
  const openAlerts = alerts.filter(isOpen);
  const count = openAlerts.length;
  return (
    <details className="group relative">
      <summary
        aria-label={`Alertas abiertas: ${count}`}
        className="flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-muted transition-colors duration-200 hover:bg-raised hover:text-ink group-open:bg-raised group-open:text-ink [&::-webkit-details-marker]:hidden"
      >
        <span className="relative flex">
          <Icon name="bell" size={15} play={count > 0} />
          {count > 0 ? (
            <span
              aria-hidden="true"
              className="absolute -right-px -top-px h-1.5 w-1.5 rounded-full bg-danger"
            />
          ) : null}
        </span>
        <span className="numeric">
          {count}
          <span className="hidden sm:inline"> {count === 1 ? 'alerta' : 'alertas'}</span>
        </span>
      </summary>
      <div className="fixed inset-x-4 top-16 z-40 rounded-container border border-line bg-surface p-4 text-left shadow-raised sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[21rem]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-ink">Alertas abiertas</h2>
          <Badge tone="neutral">Demo local</Badge>
        </div>
        <ul className="mt-3 divide-y divide-line/80">
          {openAlerts.slice(0, MAX_ITEMS).map((alert) => (
            <li key={alert.id} className="py-3 first:pt-1 last:pb-0">
              <p className="text-[13px] font-medium leading-snug text-ink">{alert.title}</p>
              <p className="mt-1 text-[11px] text-muted">
                {severityLabel[alert.severity]} · {alert.time}
              </p>
            </li>
          ))}
        </ul>
        <Link
          href="/alertas"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-on-context hover:underline"
        >
          Ver todas las alertas
          <Icon name="arrow-right" size={13} />
        </Link>
      </div>
    </details>
  );
}
