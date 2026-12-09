import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getActiveProject } from '@/features/projects';
import {
  changeProgram,
  getProgramView,
  getSchedule,
  ProgramCard,
  SchedulePage,
  submitProgramFile,
} from '@/features/schedule';
import { Card } from '@/shared/ui/card';
import { Skeleton } from '@/shared/ui/skeleton';

export const metadata: Metadata = {
  title: 'Programa',
};

type ProgramSectionProps = Pick<PageProps<'/programa'>, 'searchParams'> & { projectId: string };

const single = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : undefined;

/**
 * Reads the obra's programs at request time, the one in view named by `?programa=` and its
 * revision by `?revision=`; the rest of the page does not wait for it.
 */
async function ProgramSection({ projectId, searchParams }: ProgramSectionProps) {
  const { programa, revision } = await searchParams;
  const view = await getProgramView(projectId, {
    program: single(programa),
    revision: single(revision),
  });
  return (
    <ProgramCard
      view={view}
      upload={submitProgramFile.bind(null, projectId)}
      change={changeProgram.bind(null, projectId)}
      today={new Date().toISOString().slice(0, 10)}
    />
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

export default async function ProgramaPage({ searchParams }: PageProps<'/programa'>) {
  const [project, schedule] = await Promise.all([getActiveProject(), getSchedule()]);
  return (
    <SchedulePage
      schedule={schedule}
      program={
        <Suspense fallback={<ProgramFallback />}>
          <ProgramSection projectId={project.id} searchParams={searchParams} />
        </Suspense>
      }
    />
  );
}
