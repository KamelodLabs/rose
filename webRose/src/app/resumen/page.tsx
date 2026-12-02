import type { Metadata } from 'next';
import { AlertDigest, getAlerts } from '@/features/alerts';
import { getBriefing, InsightDigest } from '@/features/assistant';
import { getKpis, OverviewPage } from '@/features/overview';
import { getActiveProject, getProjects, ProjectsTable } from '@/features/projects';
import { CriticalPathSummary, getSchedule } from '@/features/schedule';

export const metadata: Metadata = {
  title: 'Resumen',
};

export default async function ResumenPage() {
  const [project, projects, kpis, schedule, alerts, briefing] = await Promise.all([
    getActiveProject(),
    getProjects(),
    getKpis(),
    getSchedule(),
    getAlerts(),
    getBriefing(),
  ]);

  return (
    <OverviewPage
      project={project}
      kpis={kpis}
      curve={schedule.curve}
      criticalPath={<CriticalPathSummary items={schedule.criticalPath} />}
      alerts={<AlertDigest alerts={alerts} />}
      insight={<InsightDigest insights={briefing.insights} />}
      portfolio={<ProjectsTable projects={projects} />}
    />
  );
}
