import type { ReactNode } from 'react';
import { formatPercent, formatPoints } from '@/shared/lib/format';
import { Badge } from '@/shared/ui/badge';
import { ButtonLink } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { DemoAction } from '@/shared/ui/demo-action';
import { Icon } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import { SCurveChart, type CurvePoint } from '@/shared/ui/s-curve-chart';
import { Stat } from '@/shared/ui/stat';
import { describeGap, type Kpi, type OverviewProject } from '../model/overview';

function AlertRail({ alerts, insight }: { alerts: ReactNode; insight: ReactNode }) {
  return (
    <Card className="p-5" aria-labelledby="alertas-resumen-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="alertas-resumen-title" className="text-base font-semibold text-ink">
            Alertas y lectura de obra
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Señales abiertas del corte y resumen local.
          </p>
        </div>
        <Badge tone="neutral">Demo</Badge>
      </div>

      <div className="mt-4">{alerts}</div>
      <div className="mt-4">{insight}</div>

      <div className="mt-4 flex flex-wrap gap-2">
        <ButtonLink href="/alertas" variant="secondary" size="sm" iconAfter="arrow-right">
          Revisar alertas
        </ButtonLink>
        <ButtonLink href="/asistente" variant="ghost" size="sm" iconAfter="arrow-right">
          Abrir asistente
        </ButtonLink>
      </div>
    </Card>
  );
}

function ProgressFigure({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className: string;
}) {
  return (
    <div>
      <dt className="text-[11px] font-medium text-muted">{label}</dt>
      <dd
        className={`numeric mt-1 font-display text-[2rem] font-semibold leading-none ${className}`}
      >
        {value}
      </dd>
    </div>
  );
}

function ProgressCard({ project, curve }: { project: OverviewProject; curve: CurvePoint[] }) {
  return (
    <Card className="p-5 sm:p-6 xl:col-span-8" aria-labelledby="avance-obra-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2
              id="avance-obra-title"
              className="text-lg font-semibold tracking-[-0.02em] text-ink"
            >
              Avance de obra
            </h2>
            {project.deviation < 0 ? <Badge tone="danger">En riesgo</Badge> : null}
          </div>
          <p className="mt-1.5 max-w-[58ch] text-sm leading-relaxed text-muted">
            Curva S contra el programa autorizado. {describeGap(project.deviation)}
          </p>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-3 border-y border-line/80 py-4">
        <ProgressFigure
          label="Físico"
          value={formatPercent(project.physical)}
          className="text-chart-physical"
        />
        <ProgressFigure
          label="Financiero"
          value={formatPercent(project.financial)}
          className="text-chart-financial"
        />
        <ProgressFigure
          label="Brecha"
          value={formatPoints(project.deviation)}
          className={project.deviation < 0 ? 'text-danger' : 'text-success'}
        />
      </dl>

      <div className="mt-4">
        <SCurveChart points={curve} />
      </div>

      <div className="mt-4 flex flex-col gap-2 border-t border-line/80 pt-3 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
        <span className="inline-flex items-center gap-1.5">
          <Icon name="clock" size={12} />
          Último registro: Selene Cárdenas, 09:38
        </span>
        <span>Datos locales de demostración</span>
      </div>
    </Card>
  );
}

type OverviewPageProps = {
  project: OverviewProject;
  kpis: Kpi[];
  curve: CurvePoint[];
  /** Slots composed by the route from other features. */
  criticalPath: ReactNode;
  alerts: ReactNode;
  insight: ReactNode;
  portfolio: ReactNode;
};

export function OverviewPage({
  project,
  kpis,
  curve,
  criticalPath,
  alerts,
  insight,
  portfolio,
}: OverviewPageProps) {
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <PageHeader
        title="Resumen de obra"
        description={`${project.name}, ${project.location}. Lectura operativa del corte con datos locales de demostración.`}
        meta={
          <span className="inline-flex items-center gap-1.5">
            <Icon name="clock" size={13} />
            Corte 29 nov 2026 · 09:42
          </span>
        }
        actions={
          <>
            <ButtonLink href="/programa" variant="secondary" icon="layers">
              Ver programa
            </ButtonLink>
            <DemoAction
              label="Descargar reporte"
              icon="download"
              variant="primary"
              message="El reporte ejecutivo se genera al conectar apiRose. Esta vista no produce archivos."
            />
          </>
        }
      />

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Stat
            key={kpi.label}
            label={kpi.label}
            value={kpi.value}
            detail={kpi.detail}
            tone={kpi.tone}
          />
        ))}
      </dl>

      <div className="grid gap-6 xl:grid-cols-12">
        <ProgressCard project={project} curve={curve} />
        <div className="flex flex-col gap-6 xl:col-span-4">
          {criticalPath}
          <AlertRail alerts={alerts} insight={insight} />
        </div>
      </div>

      {portfolio}
    </div>
  );
}
