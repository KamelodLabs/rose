'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { primaryNavigation, type NavigationItem } from '@/shared/config/navigation';
import { cn } from '@/shared/lib/cn';
import { AgentOrb } from '@/shared/ui/agent-orb';
import { BrandMark } from '@/shared/ui/brand-mark';
import { Icon } from '@/shared/ui/icon';

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}

/**
 * The desktop rail opens on hover, after a short pause so a passing pointer does not open it, and
 * at once while a keyboard user is inside it. Its text fades in with it.
 */
const railText =
  'whitespace-nowrap opacity-0 transition-opacity delay-100 duration-200 group-hover/rail:opacity-100 group-hover/rail:delay-150 group-has-[:focus-visible]/rail:opacity-100 group-has-[:focus-visible]/rail:delay-0';

/**
 * A link's mark: its glyph, or for Dosp the orb itself in black and white. At this size the orb is
 * a still frame; it faces the user, so the whole ball reads. It is 2px wider than a glyph and gives
 * the space back, so labels stay aligned.
 */
function NavMark({ icon }: { icon: NavigationItem['icon'] }) {
  return icon === 'agent' ? (
    <AgentOrb size={20} state="listening" label="" className="-mx-px text-ink" />
  ) : (
    <Icon name={icon} size={18} className="shrink-0" />
  );
}

/**
 * Dosp's name as the rail spells it, the orb standing for its o, centred on the x-height;
 * assistive tech reads "Dosp".
 */
function DospName() {
  return (
    <>
      <span aria-hidden="true">
        D
        <AgentOrb size={10} state="listening" label="" className="mx-px align-[-0.1em] text-ink" />
        sp
      </span>
      <span className="sr-only">Dosp</span>
    </>
  );
}

type SidebarLinkProps = {
  href: string;
  label: string;
  icon: NavigationItem['icon'];
  /** Count on the icon's corner, such as open alerts. */
  badge?: ReactNode;
};

function SidebarLink({ href, label, icon, badge }: SidebarLinkProps) {
  const pathname = usePathname();
  const active = isActive(pathname, href);
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative flex min-h-10 items-center gap-3 rounded-control px-[11px] text-sm font-medium transition-colors duration-200',
        active ? 'bg-context text-on-context' : 'text-muted hover:bg-raised hover:text-ink',
      )}
    >
      <NavMark icon={icon} />
      <span className={railText}>{icon === 'agent' ? <DospName /> : label}</span>
      {badge ? <span className="absolute left-[22px] top-1">{badge}</span> : null}
    </Link>
  );
}

/** The one place the shell says it runs on local demo data. */
function DemoBadge() {
  return (
    <span
      title="Datos locales, sin conexión con apiRose ni modelo de IA"
      className="inline-flex h-7 items-center gap-1.5 rounded-full border border-line px-2.5 text-[11px] font-medium text-muted"
    >
      <Icon name="info" size={13} className="text-info" />
      <span className="sm:hidden">Demo</span>
      <span className="hidden sm:inline">Modo demo</span>
      <span className="sr-only">: datos locales, sin conexión con apiRose ni modelo de IA</span>
    </span>
  );
}

type AppShellProps = {
  children: ReactNode;
  /** Active-project selector, rendered in the top bar. */
  projectSwitcher?: ReactNode;
  /** Notification menu, rendered at the end of the top bar. */
  notifications?: ReactNode;
  /** Counts on navigation links, keyed by `href`, such as open alerts on `/alertas`. */
  navBadges?: Partial<Record<string, ReactNode>>;
};

/**
 * The top bar's look: on the home it floats over the canvas without a bar, border or blur and
 * scrolls away with the conversation; everywhere else it is a sticky bar.
 */
function topBarClass(floating: boolean): string {
  return floating
    ? 'relative z-20'
    : 'sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur';
}

export function AppShell({
  children,
  projectSwitcher,
  notifications,
  navBadges = {},
}: AppShellProps) {
  const pathname = usePathname();
  // The home is the conversation, so its top bar keeps its controls but drops the bar.
  const floating = pathname === '/';

  return (
    <div className="min-h-dvh bg-canvas">
      <a
        href="#contenido"
        className="fixed left-2 top-2 z-50 -translate-y-24 rounded-control bg-primary px-3 py-2 text-sm font-semibold text-on-primary transition-transform duration-200 focus:translate-y-0"
      >
        Saltar al contenido
      </a>

      {/*
       * A 64px rail that floats 12px inside the viewport with rounded corners and opens to 248px
       * over the content, so the page keeps its width.
       */}
      <aside className="group/rail fixed inset-y-3 left-3 z-30 hidden w-16 flex-col overflow-hidden rounded-overlay border border-line bg-surface transition-[width,box-shadow] delay-100 duration-220 ease-[cubic-bezier(0.2,0,0,1)] hover:w-[248px] hover:shadow-raised hover:delay-150 has-[:focus-visible]:w-[248px] has-[:focus-visible]:shadow-raised has-[:focus-visible]:delay-0 lg:flex">
        {/* The logo is the name alone: its initial while the rail is closed, the word once open. */}
        <div className="flex h-16 shrink-0 items-center border-b border-line pl-6">
          <span className="font-display text-xl font-semibold leading-none tracking-[-0.03em] text-ink">
            D<span className={railText}>uspine</span>
          </span>
        </div>

        <nav
          aria-label="Navegación principal"
          className="flex-1 overflow-y-auto overflow-x-hidden px-[11px] py-4"
        >
          <ul className="flex flex-col gap-1">
            {primaryNavigation.map((item) => (
              <li key={item.href}>
                <SidebarLink
                  href={item.href}
                  label={item.label}
                  icon={item.icon}
                  badge={navBadges[item.href]}
                />
              </li>
            ))}
          </ul>
        </nav>

        <div className="shrink-0 border-t border-line px-[13px] py-3">
          <div className="flex items-center gap-2.5 py-1">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-line bg-context text-xs font-semibold text-on-context"
            >
              MQ
            </span>
            <span className={railText}>
              <span className="block truncate text-[13px] font-medium text-ink">
                Mariana Quiroz
              </span>
              <span className="block truncate text-[11px] text-muted">Gerencia de obra</span>
            </span>
          </div>
        </div>
      </aside>

      {/* The rail's 64px plus 12px of canvas on each side, so it never touches the top bar. */}
      <div className="lg:pl-[88px]">
        <header data-floating={floating ? '' : undefined} className={topBarClass(floating)}>
          <div className="flex h-16 items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
            {/* Small screens show the mark on workspace pages; on the home the orb stands for it. */}
            {floating ? null : (
              <span className="flex items-center gap-2 lg:hidden">
                <span className="flex h-8 w-8 items-center justify-center rounded-control bg-context text-on-context">
                  <BrandMark size={20} />
                </span>
              </span>
            )}

            {projectSwitcher}

            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <DemoBadge />
              {notifications}
              {/* The sidebar shows the session on desktop. */}
              <span className="lg:hidden">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-line bg-context text-xs font-semibold text-on-context"
                >
                  MQ
                </span>
                <span className="sr-only">Sesión de Mariana Quiroz, gerencia de obra</span>
              </span>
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
                    'relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-control text-[9.5px] font-medium leading-none transition-colors duration-200',
                    active
                      ? 'bg-context text-on-context'
                      : 'text-muted hover:bg-raised hover:text-ink',
                  )}
                >
                  <NavMark icon={item.icon} />
                  <span className="truncate">{item.label}</span>
                  {navBadges[item.href] ? (
                    <span className="absolute left-1/2 top-1.5 ml-1">{navBadges[item.href]}</span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
