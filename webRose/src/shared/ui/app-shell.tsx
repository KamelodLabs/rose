'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, type ReactNode } from 'react';
import { primaryNavigation, sectionLabel, type NavigationItem } from '@/shared/config/navigation';
import { cn } from '@/shared/lib/cn';
import { AgentOrb } from '@/shared/ui/agent-orb';
import { BrandMark } from '@/shared/ui/brand-mark';
import { useGrainScreens } from '@/shared/ui/grain-screen';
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
 * The current route takes the text colour and boxes its mark (`.nav-box`, globals.css), with no
 * hue; the other links lift their text under the pointer and show the box faintly.
 */
function navTone(active: boolean): string {
  return active ? 'text-ink' : 'text-muted hover:text-ink';
}

/**
 * A link's mark in its box: its glyph, or for Dosp the orb itself in black and white. At this size
 * the orb is a still frame lit from the upper left, so its gradient runs across the ball from the
 * glint into the night side. The rail's marks and boxes are larger than the tab bar's.
 */
function NavMark({ icon, large = false }: { icon: NavigationItem['icon']; large?: boolean }) {
  return (
    <span className={cn('nav-box', large ? 'size-10 rounded-control' : 'size-8 rounded-lg')}>
      {icon === 'agent' ? (
        <AgentOrb size={large ? 28 : 20} state="idle" label="" className="text-ink" />
      ) : (
        <Icon name={icon} size={large ? 24 : 18} className="shrink-0" />
      )}
    </span>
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

/**
 * A rail link: its mark in a 40px box, then its label. Under the pointer or a keyboard, Glacial
 * grain runs through the label and gathers at its end, a gradient in the letters from their grey
 * (`.nav-label`, globals.css; the ramp is shared/ui/grain-screen.ts's, `data-ramp`).
 */
function SidebarLink({ href, label, icon, badge }: SidebarLinkProps) {
  const pathname = usePathname();
  const active = isActive(pathname, href);
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'relative flex min-h-11 items-center gap-2 rounded-control px-0.5 text-sm font-medium transition-colors duration-200',
        navTone(active),
      )}
    >
      <NavMark icon={icon} large />
      <span className={railText}>
        <span data-ramp="" className="nav-label">
          {icon === 'agent' ? <DospName /> : label}
        </span>
      </span>
      {badge ? <span className="absolute left-[25px] top-0.5">{badge}</span> : null}
    </Link>
  );
}

/**
 * The logo is the name alone: its initial while the rail is closed, the word once it opens, on one
 * line. Each part stands in the text colour over grain copies of itself in Glacial and steel grey
 * (`.brand-grain`, globals.css). Each part is a box of its own, so the initial keeps the same
 * letter whether the rest shows or not.
 */
function Wordmark() {
  return (
    <span className="whitespace-nowrap font-display text-2xl font-semibold leading-none tracking-[-0.03em] text-ink">
      <span className="brand-grain" data-text="D">
        D
      </span>
      <span className={railText}>
        <span className="brand-grain" data-text="uspine">
          uspine
        </span>
      </span>
    </span>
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

/** The module's name after the project, `Torre Alba Norte / Programa`, where pages once had a title. */
function SectionTitle({ pathname }: { pathname: string }) {
  const label = sectionLabel(pathname);
  if (!label) return null;
  return (
    <p className="hidden min-w-0 items-center gap-2 text-[15px] sm:flex" aria-hidden="true">
      <span className="text-muted/70">/</span>
      <span className="truncate font-display font-semibold tracking-[-0.01em] text-ink">
        {label}
      </span>
    </p>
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
  /** Dosp's way in from the other pages, such as its notch on the screen's edge. */
  agent?: ReactNode;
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
  agent,
}: AppShellProps) {
  const pathname = usePathname();
  // The home is the conversation, so its top bar keeps its controls but drops the bar.
  const floating = pathname === '/';
  const railRef = useRef<HTMLElement>(null);
  useGrainScreens(railRef);

  return (
    // The modules stand on a ground of their own, so Dosp's black notch shows on them.
    <div className={cn('min-h-dvh', floating ? 'bg-canvas' : 'module-ground')}>
      <a
        href="#contenido"
        className="fixed left-2 top-2 z-50 -translate-y-24 rounded-control bg-primary px-3 py-2 text-sm font-semibold text-on-primary transition-transform duration-200 focus:translate-y-0"
      >
        Saltar al contenido
      </a>

      {/*
       * A 64px rail that floats 12px inside the viewport with rounded corners and opens to 248px
       * over the content, so the page keeps its width. It is a material of its own (`.rail`,
       * globals.css): a dark graphite with a lit rim.
       */}
      <aside
        ref={railRef}
        className="rail group/rail fixed inset-y-3 left-3 z-30 hidden w-16 flex-col overflow-hidden rounded-overlay transition-[width,box-shadow] delay-100 duration-220 ease-[cubic-bezier(0.2,0,0,1)] hover:w-[248px] hover:delay-150 has-[:focus-visible]:w-[248px] has-[:focus-visible]:delay-0 lg:flex"
      >
        <div className="rail-rule flex h-16 shrink-0 items-center border-b pl-[22px]">
          <Wordmark />
        </div>

        <nav
          aria-label="Navegación principal"
          className="flex-1 overflow-y-auto overflow-x-hidden px-[9px] py-4"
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

        <div className="rail-rule shrink-0 border-t px-[13px] py-3">
          <div className="flex items-center gap-2.5 py-1">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-ink/10 bg-ink/5 text-xs font-semibold text-ink"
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
            <SectionTitle pathname={pathname} />

            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <DemoBadge />
              {notifications}
              {/* The sidebar shows the session on desktop. */}
              <span className="lg:hidden">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-ink/10 bg-ink/5 text-xs font-semibold text-ink"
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
                    navTone(active),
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

      {agent}
    </div>
  );
}
