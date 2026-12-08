import { Badge } from '@/shared/ui/badge';
import { ButtonLink } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { DemoAction } from '@/shared/ui/demo-action';
import { Icon, type IconName } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import type { FieldTask } from '../model/field-task';
import { FieldBoard } from './field-board';

const reportCapabilities: Array<{ icon: IconName; title: string; detail: string }> = [
  {
    icon: 'image',
    title: 'Foto geolocalizada',
    detail: 'Fecha, hora y ubicación del avance o incidencia.',
  },
  {
    icon: 'file-text',
    title: 'Nota de voz',
    detail: 'Audio de campo con transcripción pendiente de conectar.',
  },
  {
    icon: 'shield-check',
    title: 'Validación de supervisión',
    detail: 'Cierre con nombre, rol y sello de tiempo local.',
  },
];

function ReportPanel() {
  return (
    <Card id="reporte" tone="soft" className="p-5 sm:p-6" aria-labelledby="reporte-title">
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5">
          <Badge tone="primary" icon="info">
            Módulo de demostración
          </Badge>
          <h2 id="reporte-title" className="mt-3 text-lg font-semibold text-ink">
            Reporte de campo
          </h2>
          <p className="mt-1.5 max-w-[54ch] text-sm leading-relaxed text-muted">
            La captura real se realiza en mobileRose y se consolida en la bitácora al conectar
            apiRose. Esta vista solo muestra la estructura del reporte.
          </p>
          <div className="mt-4">
            <DemoAction
              label="Preparar reporte"
              icon="plus"
              variant="primary"
              message="No se creó ningún reporte. La captura y el envío requieren apiRose y la app móvil."
            />
          </div>
        </div>
        <ul className="grid gap-3 sm:grid-cols-3 lg:col-span-7">
          {reportCapabilities.map((capability) => (
            <li
              key={capability.title}
              className="rounded-control border border-line/80 bg-surface p-3.5"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-control bg-context text-on-context">
                <Icon name={capability.icon} size={16} />
              </span>
              <p className="mt-2.5 text-[13px] font-semibold text-ink">{capability.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{capability.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

type FieldPageProps = {
  projectName: string;
  tasks: FieldTask[];
};

export function FieldPage({ projectName, tasks }: FieldPageProps) {
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <PageHeader
        title="Campo"
        description={`Tareas operativas, evidencia y bloqueos activos de ${projectName}. Datos locales de demostración.`}
        meta={
          <span className="inline-flex items-center gap-1.5">
            <Icon name="users" size={13} />
            Turno del 29 nov · {tasks.length} tareas · 4 cuadrillas
          </span>
        }
        actions={
          <>
            <ButtonLink href="/evidencia" variant="secondary" icon="folder">
              Ver evidencia
            </ButtonLink>
            <DemoAction
              label="Nuevo reporte"
              icon="plus"
              variant="primary"
              message="El reporte se captura en mobileRose. Esta acción no envía datos."
            />
          </>
        }
      />

      <FieldBoard tasks={tasks} />
      <ReportPanel />
    </div>
  );
}
