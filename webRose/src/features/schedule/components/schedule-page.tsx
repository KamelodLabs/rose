import { Badge } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { DemoAction } from '@/shared/ui/demo-action';
import { Icon } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import { Progress } from '@/shared/ui/progress';
import { SCurveChart, type CurvePoint } from '@/shared/ui/s-curve-chart';
import { Table, Td, Th, Tr } from '@/shared/ui/table';
import {
  criticalTone,
  milestoneTone,
  varianceClass,
  type CostRow,
  type CriticalPathItem,
  type CuringWindow,
  type MaterialRow,
  type Milestone,
  type Schedule,
} from '../model/schedule';

function CurveCard({ curve }: { curve: CurvePoint[] }) {
  return (
    <Card className="p-5 sm:p-6 xl:col-span-7" aria-labelledby="programa-curva-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="programa-curva-title" className="text-lg font-semibold text-ink">
            Curva S del programa
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Avance físico contra ejercicio financiero, corte S15.
          </p>
        </div>
        <Badge tone="warning">Brecha -3.5 pp</Badge>
      </div>
      <div className="mt-4">
        <SCurveChart points={curve} />
      </div>
    </Card>
  );
}

function CuringCard({ curing }: { curing: CuringWindow }) {
  return (
    <Card tone="accent" className="p-5 sm:p-6 xl:col-span-5" aria-labelledby="curado-title">
      <div className="flex items-center gap-2 text-on-context">
        <Icon name="clock" size={18} />
        <span className="text-xs font-semibold uppercase tracking-[0.08em]">Tiempo crítico</span>
      </div>
      <h2 id="curado-title" className="mt-3 text-lg font-semibold text-ink">
        {curing.title}
      </h2>
      <p className="mt-2 max-w-[58ch] text-sm leading-relaxed text-ink/85">{curing.body}</p>
      <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4">
        <div>
          <dt className="text-[11px] text-muted">Fraguado</dt>
          <dd className="numeric mt-1 font-display text-lg font-semibold text-ink">8 h</dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted">Curado</dt>
          <dd className="numeric mt-1 font-display text-lg font-semibold text-ink">7 días</dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted">Liberación</dt>
          <dd className="numeric mt-1 font-display text-lg font-semibold text-ink">18 dic</dd>
        </div>
      </dl>
      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted">
        <Icon name="info" size={14} className="mt-0.5 shrink-0 text-info" />
        {curing.detail}
      </p>
    </Card>
  );
}

function MasterSchedule({
  projectName,
  milestones,
}: {
  projectName: string;
  milestones: Milestone[];
}) {
  return (
    <Card className="overflow-hidden" aria-labelledby="programa-maestro-title">
      <div className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="programa-maestro-title" className="text-base font-semibold text-ink">
            Programa maestro
          </h2>
          <p className="mt-1 text-xs text-muted">{projectName} · revisión 18</p>
        </div>
        <Badge tone="danger">2 hitos con holgura negativa</Badge>
      </div>
      <div className="px-5 pb-2">
        <Table caption="Etapas del programa maestro con ventana, avance, holgura y estado">
          <thead>
            <tr>
              <Th>Etapa</Th>
              <Th>Ventana</Th>
              <Th className="min-w-[10rem]">Avance</Th>
              <Th>Holgura</Th>
              <Th>Estado</Th>
            </tr>
          </thead>
          <tbody>
            {milestones.map((milestone) => (
              <Tr key={milestone.id}>
                <Td className="min-w-[13rem] text-[13px] font-medium text-ink">{milestone.name}</Td>
                <Td className="whitespace-nowrap text-[12px] text-muted">{milestone.window}</Td>
                <Td>
                  <div className="flex items-center gap-3">
                    <Progress
                      value={milestone.progress}
                      label={`Avance de ${milestone.name}`}
                      size="sm"
                      tone={milestone.status === 'En riesgo' ? 'danger' : 'primary'}
                      className="w-28"
                    />
                    <span className="numeric text-xs text-muted">{milestone.progress}%</span>
                  </div>
                </Td>
                <Td
                  numeric
                  className={milestone.float.includes('negativos') ? 'text-danger' : 'text-muted'}
                >
                  {milestone.float}
                </Td>
                <Td>
                  <Badge tone={milestoneTone[milestone.status]}>{milestone.status}</Badge>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </div>
    </Card>
  );
}

function CriticalPathCard({ items }: { items: CriticalPathItem[] }) {
  return (
    <Card className="p-5 xl:col-span-5" aria-labelledby="programa-ruta-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="programa-ruta-title" className="text-base font-semibold text-ink">
            Ruta crítica
          </h2>
          <p className="mt-1 text-xs text-muted">Secuencia que limita la entrega.</p>
        </div>
        <Badge tone="neutral">{items.length} actividades</Badge>
      </div>
      <ol className="mt-4 divide-y divide-line/80">
        {items.map((item, index) => (
          <li key={item.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
            <span className="numeric font-mono text-[11px] leading-5 text-muted">
              {String(index + 1).padStart(2, '0')}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[13px] font-medium leading-snug text-ink">{item.activity}</p>
                <Badge tone={criticalTone[item.status]}>{item.status}</Badge>
              </div>
              <p className="mt-1 text-[11px] text-muted">
                {item.owner} · {item.window}
              </p>
              <p className="mt-1 text-[11px] text-muted">{item.impact}</p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function CostCard({ rows }: { rows: CostRow[] }) {
  return (
    <Card className="overflow-hidden xl:col-span-7" aria-labelledby="costos-title">
      <div className="flex items-start justify-between gap-3 p-5">
        <div>
          <h2 id="costos-title" className="text-base font-semibold text-ink">
            Costos y precios unitarios
          </h2>
          <p className="mt-1 text-xs text-muted">Comprometido contra presupuesto autorizado.</p>
        </div>
        <Badge tone="danger">Acero +6.8%</Badge>
      </div>
      <div className="px-5 pb-2">
        <Table caption="Costos por concepto con presupuesto, comprometido y variación">
          <thead>
            <tr>
              <Th>Concepto</Th>
              <Th>Unidad</Th>
              <Th className="text-right">Presupuesto</Th>
              <Th className="text-right">Comprometido</Th>
              <Th className="text-right">Variación</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <Tr key={row.concept}>
                <Td className="min-w-[13rem] text-[13px] font-medium text-ink">{row.concept}</Td>
                <Td className="text-[12px] text-muted">{row.unit}</Td>
                <Td numeric className="text-right">
                  {row.budget}
                </Td>
                <Td numeric className="text-right">
                  {row.committed}
                </Td>
                <Td numeric className={varianceClass(row.tone)}>
                  {row.variance}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </div>
    </Card>
  );
}

function MaterialsCard({ rows }: { rows: MaterialRow[] }) {
  return (
    <Card className="overflow-hidden" aria-labelledby="insumos-title">
      <div className="flex flex-col gap-2 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="insumos-title" className="text-base font-semibold text-ink">
            Explosión de insumos
          </h2>
          <p className="mt-1 text-xs text-muted">
            Proyectado contra consumido en el periodo. Revisión de residencia al cierre de semana.
          </p>
        </div>
        <Badge tone="warning">Acero +3.6%</Badge>
      </div>
      <div className="px-5 pb-2">
        <Table caption="Insumos proyectados contra consumidos con variación">
          <thead>
            <tr>
              <Th>Material</Th>
              <Th className="text-right">Proyectado</Th>
              <Th className="text-right">Consumido</Th>
              <Th className="text-right">Variación</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <Tr key={row.material}>
                <Td className="min-w-[12rem] text-[13px] font-medium text-ink">{row.material}</Td>
                <Td numeric className="text-right">
                  {row.projected}
                </Td>
                <Td numeric className="text-right">
                  {row.consumed}
                </Td>
                <Td numeric className={varianceClass(row.tone)}>
                  {row.variance}
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </div>
    </Card>
  );
}

type SchedulePageProps = {
  projectName: string;
  schedule: Schedule;
};

export function SchedulePage({ projectName, schedule }: SchedulePageProps) {
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <PageHeader
        title="Programa de obra"
        description="Programa maestro, ruta crítica, curva S y control de costos e insumos. Datos locales de demostración."
        meta={
          <span className="inline-flex items-center gap-1.5">
            <Icon name="refresh-cw" size={13} />
            Actualizado hoy, 08:55 · Revisión 18
          </span>
        }
        actions={
          <DemoAction
            label="Exportar programa"
            icon="download"
            variant="primary"
            message="La exportación se habilita al conectar apiRose. Esta vista no genera archivos."
          />
        }
      />

      <div className="grid gap-6 xl:grid-cols-12">
        <CurveCard curve={schedule.curve} />
        <CuringCard curing={schedule.curing} />
      </div>

      <MasterSchedule projectName={projectName} milestones={schedule.milestones} />

      <div className="grid gap-6 xl:grid-cols-12">
        <CriticalPathCard items={schedule.criticalPath} />
        <CostCard rows={schedule.costs} />
      </div>

      <MaterialsCard rows={schedule.materials} />
    </div>
  );
}
