import type { ReactNode } from 'react';
import { Badge } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { DemoAction } from '@/shared/ui/demo-action';
import { Icon } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import { Table, Td, Th, Tr } from '@/shared/ui/table';
import {
  varianceClass,
  type CostRow,
  type CuringWindow,
  type MaterialRow,
  type Schedule,
} from '../model/schedule';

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
  schedule: Schedule;
  /** The master schedule from the uploaded program, streamed by the route. */
  program: ReactNode;
};

export function SchedulePage({ schedule, program }: SchedulePageProps) {
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <PageHeader
        title="Programa de obra"
        description="Sube el Excel del programa y Duspine dibuja el Gantt, la ruta crítica y la curva S programada. Tiempo crítico, costos e insumos siguen siendo datos de demostración."
        actions={
          <DemoAction
            label="Exportar programa"
            icon="download"
            variant="secondary"
            message="La exportación se habilita al conectar apiRose. Esta vista no genera archivos."
          />
        }
      />

      {program}

      <div className="grid gap-6 xl:grid-cols-12">
        <CuringCard curing={schedule.curing} />
        <CostCard rows={schedule.costs} />
      </div>

      <MaterialsCard rows={schedule.materials} />
    </div>
  );
}
