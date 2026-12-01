import { Badge } from '@/shared/ui/badge';
import { isOpen, severityLabel, type Alert } from '../model/alert';

const MAX_ITEMS = 2;

/** Compact list of the most recent open alerts, for dashboards. */
export function AlertDigest({ alerts }: { alerts: Alert[] }) {
  return (
    <ul className="divide-y divide-line/80">
      {alerts
        .filter(isOpen)
        .slice(0, MAX_ITEMS)
        .map((alert) => (
          <li key={alert.id} className="py-3 first:pt-0">
            <div className="flex items-center gap-2">
              <Badge
                tone={alert.severity === 'critical' ? 'danger' : 'warning'}
                icon="alert-triangle"
              >
                {severityLabel[alert.severity]}
              </Badge>
              <span className="text-[11px] text-muted">{alert.time}</span>
            </div>
            <p className="mt-2 text-[13px] font-medium leading-snug text-ink">{alert.title}</p>
          </li>
        ))}
    </ul>
  );
}
