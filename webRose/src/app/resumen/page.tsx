import type { Metadata } from 'next';
import { AlertDigest, getAlerts } from '@/features/alerts';
import { getBriefing, InsightDigest } from '@/features/assistant';
import { getKpis, OverviewPage } from '@/features/overview';
import { getDemoPortfolio, ProjectsTable } from '@/features/projects';
import { CriticalPathSummary, getSchedule } from '@/features/schedule';

export const metadata: Metadata = {
  title: 'Resumen',
};

export default async function ResumenPage() {
  const [projects, kpis, schedule, alerts, briefing] = await Promise.all([
    getDemoPortfolio(),
    getKpis(),
    getSchedule(),
    getAlerts(),
    getBriefing(),
  ]);
  // Out of the menu (DEC-016), the summary is demo: its figures are the portfolio's first obra's.
  const [project] = projects;
  if (!project) throw new Error('No hay obras de demostración.');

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
