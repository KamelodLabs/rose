import { RouteOutlet } from '../route-outlet';
import { WriteScope } from '../operations/team';
import Link from 'next/link';
import type { Metadata } from 'next';
import { changeIssue, EvidenceBoard, getIssues, reportIssue } from '@/features/evidence';
import { FirstProject, getActiveProject, saveProject } from '@/features/projects';
import { getActivityOptions, todayIso } from '@/features/schedule';

export const metadata: Metadata = {
  title: 'Evidencia',
};

/**
 * The incidencias of the obra in view (DEC-031), read at request time with the activities of its
 * programs in force, for a report to point at; with no obra, the form to create one.
 */
export default function EvidenciaPage(props: PageProps<'/evidencia'>) {
  return (
    <RouteOutlet>
      <LocalEvidenciaPage {...props} />
    </RouteOutlet>
  );
}
async function LocalEvidenciaPage({ searchParams }: PageProps<'/evidencia'>) {
  const project = await getActiveProject();
  if (!project) {
    return (
      <>
        <h1 className="sr-only">Evidencia</h1>
        <FirstProject save={saveProject} />
      </>
    );
  }
  const today = todayIso();
  const [issues, activities] = await Promise.all([
    getIssues(project.id),
    getActivityOptions(project.id, today),
  ]);
  const { incidencia } = await searchParams;
  const selected = issues.find((i) => i.number === Number(incidencia))?.id;
  // Keyed by obra: a report open in one obra never carries over to another.
  return (
    <>
      <Link
        className="mb-4 inline-block py-2 font-semibold text-primary underline"
        href="/resumen?vista=archivos"
      >
        Archivos y planos
      </Link>
      <WriteScope id={project.id}>
        <EvidenceBoard
          key={project.id + (selected ?? '')}
          initialId={selected}
          projectName={project.name}
          issues={issues}
          activities={activities}
          today={today}
          report={reportIssue.bind(null, project.id)}
          change={changeIssue.bind(null, project.id)}
        />
      </WriteScope>
    </>
  );
}
