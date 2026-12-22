import { formatPercent, formatPoints } from '@/shared/lib/format';
import { Badge } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { Progress } from '@/shared/ui/progress';
import { Table, Td, Th, Tr } from '@/shared/ui/table';
import { projectStatusTone, type PortfolioProject } from '../model/project';

export function ProjectsTable({ projects }: { projects: PortfolioProject[] }) {
  return (
    <Card className="overflow-hidden" aria-labelledby="obras-activas-title">
      <div className="flex flex-col gap-2 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="obras-activas-title" className="text-base font-semibold text-ink">
            Obras activas
          </h2>
          <p className="mt-1 text-xs text-muted">Cartera operativa de demostración.</p>
        </div>
        <Badge tone="neutral">{projects.length} proyectos</Badge>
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
                  <span className="block">{formatPercent(project.physical)}</span>
                  <Progress
                    value={project.physical}
                    label={`Avance físico de ${project.name}`}
                    size="sm"
                    className="mt-1.5 w-24"
                  />
                </Td>
                <Td numeric className="text-right">
                  {formatPercent(project.financial)}
                </Td>
                <Td
                  numeric
                  className={
                    project.deviation < 0 ? 'text-right text-danger' : 'text-right text-success'
                  }
                >
                  {formatPoints(project.deviation)}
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
