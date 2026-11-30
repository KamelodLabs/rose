import {
  activeProject,
  alertSeverityLabel,
  alerts,
  criticalPath,
  operationalInsights,
  projectKpis,
  projects,
  sCurve,
} from '@/shared/fixtures/demo-data';
import { Badge, type BadgeTone } from '@/shared/ui/badge';
import { ButtonLink } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { DemoAction } from '@/shared/ui/demo-action';
import { Icon } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import { Progress } from '@/shared/ui/progress';
import { SCurveChart } from '@/shared/ui/s-curve-chart';
import { Stat } from '@/shared/ui/stat';
import { Table, Td, Th, Tr } from '@/shared/ui/table';

const projectStatusTone: Record<string, BadgeTone> = {
  'En obra': 'success',
  'En riesgo': 'danger',
  'En pausa': 'neutral',
};

const criticalTone: Record<string, BadgeTone> = {
  Crítico: 'danger',
  'En riesgo': 'warning',
  'En curso': 'primary',
};

function CriticalPath() {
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
        <Badge tone="danger">2 en riesgo</Badge>
      </div>
      <ol className="mt-4 divide-y divide-line/80">
        {criticalPath.map((item) => (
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

function AlertRail() {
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

      <ul className="mt-4 divide-y divide-line/80">
        {alerts.slice(0, 2).map((alert) => (
          <li key={alert.id} className="py-3 first:pt-0">
            <div className="flex items-center gap-2">
              <Badge
                tone={alert.severity === 'critical' ? 'danger' : 'warning'}
                icon="alert-triangle"
              >
                {alertSeverityLabel[alert.severity]}
              </Badge>
              <span className="text-[11px] text-muted">{alert.time}</span>
            </div>
            <p className="mt-2 text-[13px] font-medium leading-snug text-ink">{alert.title}</p>
          </li>
        ))}
      </ul>

      <div className="mt-4 rounded-control border border-line bg-context p-3.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-on-context">
          <Icon name="chart-line" size={14} />
          Resumen de bitácora
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-ink">{operationalInsights[0]?.body}</p>
        <p className="mt-2 text-[11px] text-muted">
          Contenido estático de demostración. No hay generación por IA conectada.
        </p>
      </div>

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

function ProgressCard() {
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
            <Badge tone="danger">En riesgo</Badge>
          </div>
          <p className="mt-1.5 max-w-[58ch] text-sm leading-relaxed text-muted">
            Curva S contra el programa autorizado. El avance físico cede 3.5 puntos frente al
            financiero.
          </p>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-3 border-y border-line/80 py-4">
        <div>
          <dt className="text-[11px] font-medium text-muted">Físico</dt>
          <dd className="numeric mt-1 font-display text-[2rem] font-semibold leading-none text-chart-physical">
            63.7%
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium text-muted">Financiero</dt>
          <dd className="numeric mt-1 font-display text-[2rem] font-semibold leading-none text-chart-financial">
            60.2%
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium text-muted">Brecha</dt>
          <dd className="numeric mt-1 font-display text-[2rem] font-semibold leading-none text-danger">
            -3.5 pp
          </dd>
        </div>
      </dl>

      <div className="mt-4">
        <SCurveChart points={sCurve} />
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

function ProjectsTable() {
  return (
    <Card className="overflow-hidden" aria-labelledby="obras-activas-title">
      <div className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="obras-activas-title" className="text-base font-semibold text-ink">
            Obras activas
          </h2>
          <p className="mt-1 text-xs text-muted">Cartera operativa de demostración.</p>
        </div>
        <Badge tone="neutral">4 proyectos</Badge>
      </div>
      <div className="px-5 pb-2">
        <Table caption="Obras activas con avance físico, financiero, brecha y estado">
          <thead>
            <tr>
              <Th>Obra</Th>
              <Th>Etapa</Th>
              <Th className="text-right">Físico</Th>
              <Th className="text-right">Financiero</Th>
              <Th className="text-right">Brecha</Th>
              <Th>Estado</Th>
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => (
              <Tr key={project.id}>
                <Td>
                  <span className="block text-[13px] font-medium text-ink">{project.name}</span>
                  <span className="mt-0.5 block text-[11px] text-muted">
                    {project.location} · {project.updated}
                  </span>
                </Td>
                <Td className="text-[13px] text-muted">{project.phase}</Td>
                <Td numeric className="text-right">
                  <span className="block">{project.physical.toFixed(1)}%</span>
                  <Progress
                    value={project.physical}
                    label={`Avance físico de ${project.name}`}
                    size="sm"
                    className="mt-1.5 w-24"
                  />
                </Td>
                <Td numeric className="text-right">
                  {project.financial.toFixed(1)}%
                </Td>
                <Td
                  numeric
                  className={
                    project.deviation < 0 ? 'text-right text-danger' : 'text-right text-success'
                  }
                >
                  {project.deviation > 0 ? '+' : ''}
                  {project.deviation.toFixed(1)} pp
                </Td>
                <Td>
                  <Badge tone={projectStatusTone[project.status]}>{project.status}</Badge>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </div>
    </Card>
  );
}

export function OverviewPage() {
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <PageHeader
        title="Resumen de obra"
        description={`${activeProject.name}, ${activeProject.location}. Lectura operativa del corte con datos locales de demostración.`}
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
        {projectKpis.map((kpi) => (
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
        <ProgressCard />
        <div className="flex flex-col gap-6 xl:col-span-4">
          <CriticalPath />
          <AlertRail />
        </div>
      </div>

      <ProjectsTable />
    </div>
  );
}
