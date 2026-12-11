import type { CSSProperties } from 'react';
import { ButtonLink } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { Icon, type IconName } from '@/shared/ui/icon';
import { PageHeader } from '@/shared/ui/page-header';
import type { FieldTask } from '../model/field-task';
import { FieldBoard } from './field-board';

/** What every field report carries, once the field team sends them. */
const reportParts: Array<{ icon: IconName; title: string; detail: string }> = [
  {
    icon: 'image',
    title: 'Foto geolocalizada',
    detail: 'Fecha, hora y ubicación del avance o de la incidencia.',
  },
  {
    icon: 'file-text',
    title: 'Nota de voz',
    detail: 'Lo que el cabo o el residente dicen en campo, transcrito.',
  },
  {
    icon: 'shield-check',
    title: 'Validación de supervisión',
    detail: 'Quién lo revisó, con su rol y la hora.',
  },
];

/**
 * The obra's field before anything is reported: field reports belong to an obra, so a new one
 * starts with none. Says where they come from and what each one carries.
 */
function NoReports({ projectName }: { projectName: string }) {
  return (
    <Card className="p-5 sm:p-6" aria-labelledby="sin-reportes-title">
      <div className="rise grid gap-5 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-control border border-line text-muted">
            <Icon name="site" size={20} />
          </span>
          <h2 id="sin-reportes-title" className="mt-4 text-base font-semibold text-ink">
            Aún no hay reportes de campo en {projectName}
          </h2>
          <p className="mt-1.5 max-w-[54ch] text-xs leading-relaxed text-muted">
            El cabo y el residente reportan desde la app móvil; aquí se revisan y se validan, y de
            ellos sale la evidencia de la obra.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-3 lg:col-span-7">
          {reportParts.map((part, index) => (
            <li
              key={part.title}
              className="rise rounded-control border border-line/80 p-3.5"
              style={{ '--rise': index + 1 } as CSSProperties}
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-control border border-line text-muted">
                <Icon name={part.icon} size={16} />
              </span>
              <p className="mt-2.5 text-[13px] font-semibold text-ink">{part.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">{part.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

type FieldPageProps = {
  /** The obra in view: its field is its own. */
  projectName: string;
  tasks: FieldTask[];
};

export function FieldPage({ projectName, tasks }: FieldPageProps) {
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <PageHeader
        title="Campo"
        meta={
          tasks.length > 0 ? (
            <span className="inline-flex items-center gap-1.5">
              <Icon name="users" size={13} />
              {tasks.length} tareas del turno
            </span>
          ) : undefined
        }
        actions={
          <ButtonLink href="/evidencia" variant="secondary" icon="viewfinder">
            Ver evidencia
          </ButtonLink>
        }
      />
      {tasks.length > 0 ? <FieldBoard tasks={tasks} /> : <NoReports projectName={projectName} />}
    </div>
  );
}
