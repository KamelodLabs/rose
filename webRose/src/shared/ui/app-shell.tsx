'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useRef, Suspense, type ReactNode } from 'react';
import { primaryNavigation, sectionLabel, type NavigationItem } from '@/shared/config/navigation';
import { Icon } from './icon';
import { BrandMark } from './brand-mark';

type AppShellProps = {
  children: ReactNode;
  projectSwitcher?: ReactNode;
  notifications?: ReactNode;
  agent?: ReactNode;
  view?: string;
  navBadges?: Partial<Record<string, ReactNode>>;
};
function NavItem({
  item,
  badge,
  view,
}: {
  view?: string;
  item: NavigationItem;
  badge?: ReactNode;
}) {
  const pathname = usePathname();
  const active =
    item.href === '/'
      ? pathname === '/' || pathname === '/asistente'
      : pathname.startsWith(item.href) && !view;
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
const areas = new Map([
  ['control', 'Control'],
  ['equipo', 'Equipo'],
  ['archivos', 'Archivos'],
  ['costos', 'Costos'],
]);
function Area(props: AppShellProps) {
  const key = useSearchParams().get('vista') ?? '';
  return <Frame {...props} view={areas.get(key)} />;
}
export function AppShell(props: AppShellProps) {
  const path = usePathname();
  return path === '/resumen' ? (
    <Suspense fallback={<Frame {...props} />}>
      <Area {...props} />
    </Suspense>
  ) : (
    <Frame {...props} />
  );
}
function Management({ view }: { view?: string }) {
  return (
    <>
      {(
        [
          ['archivos', 'folder'],
          ['costos', 'table'],
          ['control', 'workflow'],
        ] as const
      ).map(([key, icon]) => (
        <Link
          key={key}
          aria-current={view === areas.get(key) ? 'page' : undefined}
          href={'/resumen?vista=' + key}
        >
          <Icon name={icon} />
          {areas.get(key)}
        </Link>
      ))}
    </>
  );
}
function WorkspaceMenu({ view, children }: { view?: string; children: ReactNode }) {
  const panel = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="workspace-trigger"
        aria-label="Menú de obra"
        aria-haspopup="dialog"
        onClick={() => panel.current?.showModal()}
      >
        <Icon name="menu" />
      </button>
      <dialog ref={panel} className="workspace-menu" aria-label="Menú de obra">
        <div className="flex items-center justify-between border-b border-line pb-3">
          <strong>Menú de obra</strong>
          <form method="dialog">
            <button aria-label="Cerrar menú" className="grid size-11 place-items-center">
              <Icon name="x" />
            </button>
          </form>
        </div>
        <nav
          aria-label="Secciones de obra"
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('a'))
              panel.current?.close();
          }}
        >
          {children}
          <p>Gestión</p>
          <Management view={view} />
          <Link
            aria-current={view === areas.get('equipo') ? 'page' : undefined}
            href="/resumen?vista=equipo"
          >
            <Icon name="users" />
            Perfil y equipo
          </Link>
        </nav>
      </dialog>
    </>
  );
}
function Frame({
  children,
  view,
  projectSwitcher,
  notifications,
  navBadges = {},
  agent,
}: AppShellProps) {
  const pathname = usePathname();
  const links = primaryNavigation.map((item) => (
    <NavItem view={view} key={item.href} item={item} badge={navBadges[item.href]} />
  ));
  return (
    <div className={pathname === '/' ? 'bg-canvas' : 'module-ground'}>
      <a
        href="#contenido"
        className="fixed left-2 top-2 z-50 transition-none -translate-y-24 rounded-control bg-primary px-3 py-2 text-on-primary focus:translate-y-0"
      >
        Saltar al contenido
      </a>
      <aside aria-label="Espacio de trabajo" className="site-index">
        <Link href="/" className="site-logo">
          <BrandMark size={32} />
          <span>Duspine</span>
        </Link>
        <nav aria-label="Navegación principal">
          <p>Espacio de trabajo</p>
          {links.slice(0, 2)}
          <p>Operación</p>
          {links.slice(2)}
          <p>Gestión</p>
          <Management view={view} />
        </nav>
        <Link
          aria-current={view === areas.get('equipo') ? 'page' : undefined}
          href="/resumen?vista=equipo"
          className="site-profile"
        >
          <Icon name="user" />
          <span>
            Mi espacio<small>Perfil y equipo</small>
          </span>
          <Icon name="settings" size={17} />
        </Link>
      </aside>
      <div className="site-body">
        <header className="site-bar">
          <WorkspaceMenu view={view}>{links}</WorkspaceMenu>
          <span className="hidden text-sm text-muted sm:inline">Obra</span>
          <div className="min-w-0">{projectSwitcher}</div>
          <span className="hidden gap-4 text-sm font-semibold md:flex">
            <span aria-hidden className="font-normal text-muted">
              /
            </span>
            {view ?? sectionLabel(pathname) ?? 'Dosp'}
          </span>
          <div className="ml-auto">{notifications}</div>
          <Link
            aria-current={view === areas.get('equipo') ? 'page' : undefined}
            href="/resumen?vista=equipo"
            className="p-2"
            aria-label="Equipo de obra"
          >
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
