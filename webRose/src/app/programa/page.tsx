import { RouteOutlet } from '../route-outlet';
import { ProgramScope } from '../operations/team';
import { Planner } from '../operations/planner';
import { workspace } from '../workspace';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FirstProject, getActiveProject, saveProject } from '@/features/projects';
import {
  changeProgram,
  getProgramView,
  ProgramCard,
  SchedulePage,
  submitProgramFile,
  todayIso,
} from '@/features/schedule';
import { Card } from '@/shared/ui/card';
import { Skeleton } from '@/shared/ui/skeleton';

export const metadata: Metadata = {
  title: 'Programa',
};

type ProgramSectionProps = Pick<PageProps<'/programa'>, 'searchParams'>;

const single = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : undefined;

/**
 * Reads the obra in view and its programs at request time, the one in view named by `?programa=`
 * and its revision by `?revision=`; the rest of the page does not wait for it. With no obra yet,
 * the form to create one, since programs are saved under an obra.
 */
async function ProgramSection({ searchParams }: ProgramSectionProps) {
  const [project, { programa, revision, plan }] = await Promise.all([
    getActiveProject(),
    searchParams,
  ]);
  if (!project) return <FirstProject save={saveProject} />;
  const view = await getProgramView(project.id, {
    program: single(programa),
    revision: single(revision),
  });
  // Keyed by obra: an upload or a change open in one obra never carries over to another.
  const work = await workspace();
  return (
    <>
      {work ? (
        <details
          key={work.id + work.plan?.scope}
          id="plan-local"
          open={plan !== 'original' && (!revision || plan === 'local')}
          className="plan-disclosure mb-5 rounded-container border border-line bg-surface p-4"
        >
          <summary className="cursor-pointer py-1 font-display text-lg font-semibold text-primary">
            Plan de trabajo · Calendario y dependencias
          </summary>
          <Planner work={work} />
        </details>
      ) : null}
      <ProgramScope id={project.id}>
        <ProgramCard
          projectId={project.id}
          key={project.id}
          view={view}
          upload={submitProgramFile.bind(null, project.id)}
          change={changeProgram.bind(null, project.id)}
          today={todayIso()}
        />
      </ProgramScope>
    </>
  );
}

function ProgramFallback() {
  return (
    <Card className="p-4" aria-busy="true" aria-label="Cargando el programa de obra">
      <Skeleton className="h-5 w-48" />
      <Skeleton className="mt-4 h-64 w-full" />
    </Card>
  );
}

export default function ProgramaPage(props: PageProps<'/programa'>) {
  return (
    <RouteOutlet>
      <LocalProgramaPage {...props} />
    </RouteOutlet>
  );
}
function LocalProgramaPage({ searchParams }: PageProps<'/programa'>) {
  return (
    <SchedulePage
      program={
        <Suspense fallback={<ProgramFallback />}>
          <ProgramSection searchParams={searchParams} />
        </Suspense>
      }
    />
  );
}
