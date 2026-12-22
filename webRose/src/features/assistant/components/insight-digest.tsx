import { Icon } from '@/shared/ui/icon';
import type { Insight } from '../model/briefing';

/** Headline insight from the logbook, for dashboards. Renders nothing without insights. */
export function InsightDigest({ insights }: { insights: Insight[] }) {
  const [headline] = insights;
  if (!headline) return null;
  return (
    <div className="rounded-control border border-line bg-context p-3.5">
      <div className="flex items-center gap-2 text-xs font-semibold text-on-context">
        <Icon name="chart-line" size={14} />
        Resumen de bitácora
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-ink">{headline.body}</p>
      <p className="mt-2 text-[11px] text-muted">
        Contenido estático de demostración. No hay generación por IA conectada.
      </p>
    </div>
  );
}
