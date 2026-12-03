import { Badge } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { Icon } from '@/shared/ui/icon';
import { criticalTone, type CriticalPathItem } from '../model/schedule';

/** Critical path card for dashboards: what limits the delivery date today. */
export function CriticalPathSummary({ items }: { items: CriticalPathItem[] }) {
  const critical = items.filter((item) => item.status === 'Crítico').length;
  return (
    <Card className="p-5" aria-labelledby="ruta-critica-title">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="ruta-critica-title" className="text-base font-semibold text-ink">
            Ruta crítica
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Actividades que hoy limitan la fecha de entrega.
          </p>
        </div>
        <Badge tone="danger">{critical} en riesgo</Badge>
      </div>
      <ol className="mt-4 divide-y divide-line/80">
        {items.map((item) => (
          <li key={item.id} className="py-3 first:pt-0 last:pb-0">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[13px] font-medium leading-snug text-ink">{item.activity}</p>
              <Badge tone={criticalTone[item.status]}>{item.status}</Badge>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              {item.owner} · {item.window}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
              <Icon name="alert-triangle" size={12} className="text-warning" />
              {item.impact}
            </p>
          </li>
        ))}
      </ol>
    </Card>
  );
}
