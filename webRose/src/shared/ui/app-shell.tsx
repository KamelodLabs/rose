'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { primaryNavigation } from '@/shared/config/navigation';
import { alerts, alertSeverityLabel, projects } from '@/shared/fixtures/demo-data';
import { cn } from '@/shared/lib/cn';
import { Badge } from '@/shared/ui/badge';
import { BrandMark } from '@/shared/ui/brand-mark';
import { Icon, type IconName } from '@/shared/ui/icon';

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}

function SidebarLink({ href, label, icon }: { href: string; label: string; icon: IconName }) {
  const pathname = usePathname();
  const active = isActive(pathname, href);
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex min-h-10 items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors duration-200',
        active ? 'bg-context text-on-context' : 'text-muted hover:bg-raised hover:text-ink',
      )}
    >
      <Icon name={icon} size={18} />
      {label}
    </Link>
  );
}

function ProjectSwitcher({ compact = false }: { compact?: boolean }) {
  const [selected, setSelected] = useState(projects[0]?.id ?? '');
  return (
    <div className={cn('relative min-w-0', compact ? 'max-w-[8.5rem]' : 'max-w-[15rem]')}>
      <label htmlFor={compact ? 'active-project-mobile' : 'active-project'} className="sr-only">
        Proyecto activo
      </label>
      <select
        id={compact ? 'active-project-mobile' : 'active-project'}
        value={selected}
        onChange={(event) => setSelected(event.target.value)}
        className="h-9 w-full appearance-none truncate rounded-control border border-control-line bg-raised pl-3 pr-8 text-[13px] font-medium text-ink transition-colors duration-200 hover:border-focus"
      >
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
      <Icon
        name="chevron-down"
        size={13}
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted"
      />
    </div>
  );
}

function Notifications() {
  const openAlerts = alerts.filter((alert) => alert.status !== 'Resuelta').slice(0, 3);
  return (
    <details className="group relative">
      <summary
        aria-label={`Notificaciones, ${openAlerts.length} abiertas`}
        className="relative flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-control border border-transparent text-muted transition-colors duration-200 hover:border-line hover:bg-raised hover:text-ink [&::-webkit-details-marker]:hidden"
      >
        <Icon name="bell" size={19} />
        <span className="numeric absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-none text-canvas">
          {openAlerts.length}
        </span>
      </summary>
      <div className="absolute right-0 top-12 z-40 w-[min(21rem,calc(100vw-2rem))] rounded-container border border-line bg-surface p-4 shadow-raised">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-ink">Alertas recientes</h2>
          <Badge tone="neutral">Demo local</Badge>
        </div>
        <ul className="mt-3 divide-y divide-line/80">
          {openAlerts.map((alert) => (
            <li key={alert.id} className="py-3 first:pt-1 last:pb-0">
              <p className="text-[13px] font-medium leading-snug text-ink">{alert.title}</p>
              <p className="mt-1 text-[11px] text-muted">
                {alertSeverityLabel[alert.severity]} · {alert.time}
              </p>
            </li>
          ))}
        </ul>
        <Link
          href="/alertas"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-on-context hover:underline"
        >
          Ver todas las alertas
          <Icon name="arrow-right" size={13} />
        </Link>
      </div>
    </details>
  );
}

function MobileSearch() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={open ? 'Cerrar búsqueda' : 'Abrir búsqueda'}
        aria-expanded={open}
        aria-controls="mobile-workspace-search"
        onClick={() => setOpen((current) => !current)}
        className="flex h-10 w-10 items-center justify-center rounded-control text-muted hover:bg-raised hover:text-ink md:hidden"
      >
        <Icon name={open ? 'x' : 'search'} size={19} />
      </button>
      {open ? (
        <div id="mobile-workspace-search" className="border-t border-line px-4 py-2.5 md:hidden">
          <label htmlFor="workspace-search-mobile" className="sr-only">
            Buscar en la obra
          </label>
          <div className="relative">
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              id="workspace-search-mobile"
              type="search"
              autoFocus
              placeholder="Buscar en la obra…"
              className="h-10 w-full rounded-control border border-control-line bg-raised pl-9 pr-3 text-base text-ink placeholder:text-muted/80"
            />
          </div>
        </div>
      ) : null}
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh bg-canvas">
      <a
        href="#contenido"
        className="fixed left-2 top-2 z-50 -translate-y-24 rounded-control bg-primary px-3 py-2 text-sm font-semibold text-on-primary transition-transform duration-200 focus:translate-y-0"
      >
        Saltar al contenido
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-line px-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-control bg-context text-on-context">
            <BrandMark size={24} />
          </span>
          <span className="min-w-0">
            <span className="block font-display text-[17px] font-semibold leading-none tracking-[-0.03em] text-ink">
              Duspine
            </span>
            <span className="mt-1 block text-[11px] leading-none text-muted">
              Obra bajo control
            </span>
          </span>
        </div>

        <nav aria-label="Navegación principal" className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="flex flex-col gap-1">
            {primaryNavigation.map((item) => (
              <li key={item.href}>
                <SidebarLink href={item.href} label={item.label} icon={item.icon} />
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-line p-3">
          <div className="rounded-container border border-line bg-raised p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <Icon name="info" size={14} className="text-info" />
              Modo demo
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              Los datos son locales. No hay conexión con apiRose.
            </p>
          </div>
          <div className="mt-3 flex items-center gap-2.5 px-1 py-1">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line bg-context text-xs font-semibold text-on-context"
            >
              MQ
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[13px] font-medium text-ink">
                Mariana Quiroz
              </span>
              <span className="block truncate text-[11px] text-muted">Gerencia de obra</span>
            </span>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur">
          <div className="flex h-16 items-center gap-2 border-b border-line px-4 sm:gap-3 sm:px-6 lg:px-8">
            <span className="flex items-center gap-2 lg:hidden">
              <span className="flex h-8 w-8 items-center justify-center rounded-control bg-context text-on-context">
                <BrandMark size={20} />
              </span>
            </span>

            <ProjectSwitcher compact />

            <div className="hidden min-w-0 flex-1 md:block">
              <label htmlFor="workspace-search" className="sr-only">
                Buscar en la obra
              </label>
              <div className="relative max-w-[26rem]">
                <Icon
                  name="search"
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  id="workspace-search"
                  type="search"
                  placeholder="Buscar en la obra…"
                  className="h-10 w-full rounded-control border border-control-line bg-raised pl-9 pr-3 text-sm text-ink placeholder:text-muted/80 transition-colors duration-200 hover:border-focus"
                />
              </div>
            </div>

            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <span className="hidden items-center gap-1.5 pr-2 text-[11px] text-muted xl:flex">
                <Icon name="refresh-cw" size={13} className="text-success" />
                Sincronizado 09:42
              </span>
              <MobileSearch />
              <Notifications />
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line bg-context text-xs font-semibold text-on-context"
              >
                MQ
              </span>
              <span className="sr-only">Sesión de Mariana Quiroz, gerencia de obra</span>
            </div>
          </div>
        </header>

        <main
          id="contenido"
          className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8"
        >
          {children}
        </main>
      </div>

      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="mx-auto flex max-w-[1440px] items-stretch gap-0.5 px-1.5 py-1.5">
          {primaryNavigation.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href} className="min-w-0 flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-14 flex-col items-center justify-center gap-1 rounded-control text-[9.5px] font-medium leading-none transition-colors duration-200',
                    active
                      ? 'bg-context text-on-context'
                      : 'text-muted hover:bg-raised hover:text-ink',
                  )}
                >
                  <Icon name={item.icon} size={18} />
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
