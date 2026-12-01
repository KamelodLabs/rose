import { Badge } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { DemoAction } from '@/shared/ui/demo-action';
import { Icon } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import {
  trendLabel,
  trendTone,
  type Briefing,
  type DelayPattern,
  type Insight,
  type LogEntry,
} from '../model/briefing';
import { PromptComposer } from './prompt-composer';

function SummaryCard({ insights, entries }: { insights: Insight[]; entries: LogEntry[] }) {
  return (
    <Card className="p-5 sm:p-6" aria-labelledby="resumen-bitacora-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="resumen-bitacora-title" className="text-lg font-semibold text-ink">
            Resumen de bitácora
          </h2>
          <p className="mt-1 text-xs text-muted">Corte 29 nov 2026 · 14 entradas</p>
        </div>
        <Badge tone="neutral" icon="info">
          Contenido estático
        </Badge>
      </div>

      <p className="mt-4 max-w-[66ch] text-sm leading-relaxed text-ink">
        La semana cierra con 3.5 puntos de brecha entre avance físico y financiero. El colado N-04 y
        la fachada poniente concentran la ruta crítica. La evidencia fotográfica del colado sigue
        incompleta y el consumo de acero supera la explosión aprobada en 3.6%.
      </p>

      <ul className="mt-4 grid gap-3 border-t border-line/80 pt-4">
        {insights.map((insight) => (
          <li key={insight.id} className="flex items-start gap-2.5">
            <Icon name="circle-check" size={15} className="mt-0.5 shrink-0 text-on-context" />
            <div>
              <p className="text-[13px] font-medium text-ink">{insight.title}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">{insight.body}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-5 border-t border-line/80 pt-4">
        <h3 className="text-xs font-semibold text-ink">Entradas que sustentan el resumen</h3>
        <ul className="mt-2 divide-y divide-line/80">
          {entries.slice(0, 3).map((entry) => (
            <li key={entry.id} className="py-2.5 first:pt-0 last:pb-0">
              <p className="text-[12px] leading-relaxed text-ink">{entry.body}</p>
              <p className="mt-1 text-[10px] text-muted">
                {entry.author} · {entry.time} · {entry.capture}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 text-[11px] text-muted">
        Resumen de demostración escrito a mano. No se ejecutó ningún modelo de lenguaje.
      </p>
    </Card>
  );
}

function DelayPatternsCard({ patterns }: { patterns: DelayPattern[] }) {
  return (
    <Card className="p-5" aria-labelledby="patrones-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="patrones-title" className="text-base font-semibold text-ink">
            Patrones de retraso
          </h2>
          <p className="mt-1 text-xs text-muted">Señales recurrentes del programa y la bitácora.</p>
        </div>
        <Badge tone="warning">{patterns.length} patrones</Badge>
      </div>
      <ul className="mt-4 divide-y divide-line/80">
        {patterns.map((pattern) => (
          <li key={pattern.id} className="py-3.5 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-ink">{pattern.title}</p>
              <Badge tone={trendTone[pattern.trend]}>{trendLabel[pattern.trend]}</Badge>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted">{pattern.detail}</p>
            <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px]">
              <div className="flex gap-1.5">
                <dt className="text-muted">Frecuencia:</dt>
                <dd className="font-medium text-ink">{pattern.occurrences}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt className="text-muted">Impacto:</dt>
                <dd className="font-medium text-ink">{pattern.impact}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ExecutiveReportCard() {
  return (
    <Card tone="soft" className="p-5 sm:p-6" aria-labelledby="reporte-ejecutivo-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="reporte-ejecutivo-title" className="text-lg font-semibold text-ink">
            Reporte ejecutivo
          </h2>
          <p className="mt-1 text-xs text-muted">Borrador de corte para gerencia central.</p>
        </div>
        <Badge tone="primary">Borrador local</Badge>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-control border border-line/80 bg-surface p-3.5">
          <p className="text-[11px] font-medium text-muted">Avance</p>
          <p className="numeric mt-1 font-display text-xl font-semibold text-ink">63.7%</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Físico, 3.5 pp debajo del financiero.
          </p>
        </div>
        <div className="rounded-control border border-line/80 bg-surface p-3.5">
          <p className="text-[11px] font-medium text-muted">Riesgo</p>
          <p className="mt-1 text-[13px] font-semibold text-ink">Colado N-04</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Evidencia incompleta y curado en curso.
          </p>
        </div>
        <div className="rounded-control border border-line/80 bg-surface p-3.5">
          <p className="text-[11px] font-medium text-muted">Decisión</p>
          <p className="mt-1 text-[13px] font-semibold text-ink">Revisar acero</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Consumo del eje D 6.8% arriba del presupuesto.
          </p>
        </div>
      </div>
      <div className="mt-4">
        <DemoAction
          label="Descargar borrador"
          icon="download"
          variant="secondary"
          message="El borrador no se genera ni se descarga. Esta acción requiere apiRose en una versión posterior."
        />
      </div>
    </Card>
  );
}

function SourcesCard({ sources }: { sources: string[] }) {
  return (
    <Card className="p-5" aria-labelledby="fuentes-title">
      <h2 id="fuentes-title" className="text-base font-semibold text-ink">
        Fuentes de la lectura
      </h2>
      <p className="mt-1 text-xs text-muted">Datos locales que alimentan las tarjetas estáticas.</p>
      <ul className="mt-3 divide-y divide-line/80">
        {sources.map((source) => (
          <li key={source} className="flex items-center gap-2.5 py-2.5 text-xs">
            <Icon name="file-text" size={14} className="text-muted" />
            <span className="text-ink">{source}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 rounded-control border border-line bg-raised p-3 text-[11px] leading-relaxed text-muted">
        No hay transcripción, búsqueda semántica ni inferencia conectadas. El contenido refleja los
        fixtures de demostración.
      </p>
    </Card>
  );
}

export function AssistantPage({ briefing }: { briefing: Briefing }) {
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <PageHeader
        title="Asistente de obra"
        description="Resumen de bitácora, patrones de retraso y borrador ejecutivo. Todo el contenido es estático y local; no hay IA conectada."
        meta={
          <span className="inline-flex items-center gap-1.5">
            <Icon name="chart-line" size={13} />
            Lectura de demostración · Corte 29 nov 2026
          </span>
        }
      />

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="flex flex-col gap-6 xl:col-span-7">
          <SummaryCard insights={briefing.insights} entries={briefing.logEntries} />
          <DelayPatternsCard patterns={briefing.delayPatterns} />
          <ExecutiveReportCard />
        </div>
        <div className="flex flex-col gap-6 xl:col-span-5">
          <PromptComposer suggestions={briefing.promptSuggestions} />
          <SourcesCard sources={briefing.sources} />
        </div>
      </div>
    </div>
  );
}
