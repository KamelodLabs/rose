import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import './globals.css';
import { AlertCount, AlertNotifications, getAlerts } from '@/features/alerts';
import { DospNotch, getBriefing } from '@/features/assistant';
import {
  chooseProject,
  getActiveProject,
  getProjects,
  ProjectSwitcher,
  saveProject,
} from '@/features/projects';
import { AppShell } from '@/shared/ui/app-shell';
import { Skeleton } from '@/shared/ui/skeleton';

export const metadata: Metadata = {
  title: {
    default: 'Duspine · Obra bajo control',
    template: '%s · Duspine',
  },
  description:
    'Plataforma de operación de obra: avance físico y financiero, campo, documentos, alertas y asistente.',
  applicationName: 'Duspine',
  icons: {
    icon: '/favicon.svg',
  },
};

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F1F3F4' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

async function ShellProjectSwitcher() {
  const [projects, active] = await Promise.all([getProjects(), getActiveProject()]);
  return (
    <ProjectSwitcher
      projects={projects}
      currentId={active?.id ?? null}
      choose={chooseProject}
      save={saveProject}
    />
  );
}

async function ShellNotifications() {
  const alerts = await getAlerts();
  return <AlertNotifications alerts={alerts} />;
}

async function ShellDosp() {
  const briefing = await getBriefing();
  return <DospNotch replies={briefing.agentReplies} />;
}

async function ShellAlertCount() {
  const alerts = await getAlerts();
  return <AlertCount alerts={alerts} />;
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es-MX" className="h-full antialiased">
      <body className="min-h-full">
        <AppShell
          projectSwitcher={
            <Suspense fallback={<Skeleton className="h-8 w-36" />}>
              <ShellProjectSwitcher />
            </Suspense>
          }
          notifications={
            <Suspense fallback={<Skeleton className="h-8 w-24" />}>
              <ShellNotifications />
            </Suspense>
          }
          agent={
            <Suspense fallback={null}>
              <ShellDosp />
            </Suspense>
          }
          navBadges={{
            '/alertas': (
              <Suspense fallback={null}>
                <ShellAlertCount />
              </Suspense>
            ),
          }}
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}
