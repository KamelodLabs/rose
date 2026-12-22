import type { ReactNode } from 'react';
import { PageHeader } from '@/shared/ui/page-header';

type SchedulePageProps = {
  /** The obra's programs, streamed by the route, or the form to create the obra first. */
  program: ReactNode;
};

export function SchedulePage({ program }: SchedulePageProps) {
  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <PageHeader title="Programa de obra" />
      {program}
    </div>
  );
}
