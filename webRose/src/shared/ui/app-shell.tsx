'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { primaryNavigation, sectionLabel, type NavigationItem } from '@/shared/config/navigation';
import { Icon } from './icon';
import { BrandMark } from './brand-mark';

type AppShellProps = {
  children: ReactNode;
  projectSwitcher?: ReactNode;
  notifications?: ReactNode;
  agent?: ReactNode;
  navBadges?: Partial<Record<string, ReactNode>>;
};
function NavItem({ item, badge }: { item: NavigationItem; badge?: ReactNode }) {
  const pathname = usePathname();
  const active =
    item.href === '/'
      ? pathname === '/' || pathname === '/asistente'
      : pathname.startsWith(item.href);
  return (
    <Link href={item.href} aria-current={active ? 'page' : undefined}>
      {item.icon === 'agent' ? (
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M2 10v4m5-8v12m5-15v18m5-15v12m5-8v4" />
        </svg>
      ) : (
        <Icon name={item.icon} size={20} />
      )}
      <span>{item.label}</span>
      {badge ? <span className="site-count">{badge}</span> : null}
    </Link>
  );
}
export function AppShell({
  children,
  projectSwitcher,
  notifications,
  navBadges = {},
  agent,
}: AppShellProps) {
  const pathname = usePathname();
  const links = primaryNavigation.map((item) => (
    <NavItem key={item.href} item={item} badge={navBadges[item.href]} />
  ));
  return (
    <div className={pathname === '/' ? 'bg-canvas' : 'module-ground'}>
      <a
        href="#contenido"
        className="fixed left-2 top-2 z-50 -translate-y-24 rounded-control bg-primary px-3 py-2 text-on-primary focus:translate-y-0"
      >
        Saltar al contenido
      </a>
      <aside className="site-index">
        <Link href="/" className="site-logo">
          <BrandMark size={32} />
          Duspine
        </Link>
        <nav aria-label="Navegación principal">
          <p>Espacio de trabajo</p>
          {links.slice(0, 2)}
          <p>Operación</p>
          {links.slice(2)}
          <p>Gestión</p>
          <Link href="/resumen?vista=archivos">
            <Icon name="folder" />
            Archivos
          </Link>
          <Link href="/resumen?vista=costos">
            <Icon name="table" />
            Costos
          </Link>
          <Link href="/resumen?vista=control">
            <Icon name="workflow" />
            Control
          </Link>
        </nav>
        <Link href="/resumen?vista=equipo" className="site-profile">
          <Icon name="user" />
          <span>
            Mi espacio<small>Perfil y equipo</small>
          </span>
          <Icon name="settings" size={17} />
        </Link>
      </aside>
      <div className="site-body">
        <header className="site-bar">
          <BrandMark className="shrink-0 text-primary lg:hidden" />
          <span className="hidden text-sm text-muted sm:inline">Obra</span>
          <div className="min-w-0">{projectSwitcher}</div>
          <span className="hidden gap-4 text-sm font-semibold md:flex">
            <span aria-hidden className="font-normal text-muted">
              /
            </span>
            {sectionLabel(pathname) ?? 'Dosp'}
          </span>
          <div className="ml-auto">{notifications}</div>
          <Link href="/resumen?vista=equipo" className="p-2" aria-label="Equipo de obra">
            <Icon name="users" />
          </Link>
        </header>
        <main id="contenido" className="site-main">
          {children}
        </main>
      </div>
      <nav className="site-tabs" aria-label="Navegación móvil">
        {links}
      </nav>
      {agent}
    </div>
  );
}
