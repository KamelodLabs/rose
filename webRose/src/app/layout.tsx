import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import './globals.css';
import './section.css';
import './operations.css';
import './connected.css';
import { AlertLink } from './field-journal';
import { Desk } from './desk';
import { workspace } from './workspace';
import {
  chooseProject,
  getActiveProject,
  getProjects,
  ProjectSwitcher,
  saveProject,
} from '@/features/projects';
import { AppShell } from '@/shared/ui/app-shell';
import { Skeleton } from '@/shared/ui/skeleton';
import { readLinkedPlan } from '@/features/schedule';
import { Connected } from './connected';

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
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

async function ShellProjectSwitcher() {
  const [projects, active] = await Promise.all([getProjects(), getActiveProject()]);
  if (!active) return <strong className="text-sm">Espacio personal</strong>;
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
  const project = await getActiveProject();
  return project ? <AlertLink id={project.id} /> : null;
}

async function ShellDosp() {
  return <Desk panel work={await workspace()} />;
}

async function ShellAlertCount() {
  const project = await getActiveProject();
  return project ? <AlertLink id={project.id} badge /> : null;
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  const local = (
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
  );
  return (
    <html lang="es-MX" data-scroll-behavior="smooth" className="h-full antialiased">
      <body className="min-h-full">
        <Suspense fallback={<Skeleton className="h-16 w-full" />}>
          <Connected
            readPlan={readLinkedPlan}
            paired={process.env.NODE_ENV === 'development' && !!process.env.DUSPINE_LOCAL_ORIGIN}
            localShell={local}
          >
            {children}
          </Connected>
        </Suspense>
      </body>
    </html>
  );
}
