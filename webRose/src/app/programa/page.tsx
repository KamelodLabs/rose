import type { Metadata } from 'next';
import { getActiveProject } from '@/features/projects';
import { getSchedule, SchedulePage } from '@/features/schedule';

export const metadata: Metadata = {
  title: 'Programa',
};

export default async function ProgramaPage() {
  const [project, schedule] = await Promise.all([getActiveProject(), getSchedule()]);
  return <SchedulePage projectName={project.name} schedule={schedule} />;
}
