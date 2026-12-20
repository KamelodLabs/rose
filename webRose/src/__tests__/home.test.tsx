import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const navigation = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { Desk } from '@/app/desk';
import { Overview } from '@/app/resumen/overview';
import { AppShell } from '@/shared/ui/app-shell';

describe('Duspine home', () => {
  it('opens on a one-line reading, without a dashboard in the conversation', async () => {
    render(<Desk work={null} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Soy Dosp.' })).toBeDefined();
    expect(screen.getByRole('img', { name: /Asistente de obra/ })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Crear obra' }).getAttribute('href')).toBe('/programa');
    expect(screen.queryByText('Colado N-04')).toBeNull(); // The composer holds the question over its tools: attach and send (dictation only shows where
    // the browser can recognise speech, which jsdom cannot).
    const composer = screen.getByRole('textbox', { name: 'Pregunta al asistente' }).closest('form');
    expect(
      within(composer!)
        .getAllByRole('button')
        .map((button) => button.ariaLabel),
    ).toEqual(['Adjuntar archivos', 'Enviar pregunta']);
  });
});

describe('Duspine overview', () => {
  it('uses the same incident folio and singular counts across Dosp and summary', () => {
    const work = {
      name: 'Sur',
      id: 'sur',
      issues: [{ number: 1, title: 'Acceso', place: 'Sur', status: 'open' }],
      activities: [{ name: 'Losa', program: 'Obra', critical: false, underWay: true }],
    };
    render(<Desk work={work} />);
    expect(screen.getByText('1 incidencia pendiente')).toBeDefined();
    expect(screen.getByText(/1 actividad vigente/)).toBeDefined();
    cleanup();
    render(<Overview work={work} />);
    expect(screen.getByRole('link', { name: /INC-001/ }).getAttribute('href')).toBe(
      '/evidencia?incidencia=1',
    );
  });
  it('uses selected project records instead of a fixture dashboard', () => {
    render(
      <Overview
        work={{
          name: 'Norte',
          id: 'norte',
          issues: [],
          activities: [{ name: 'Losa', program: 'Obra', critical: false, underWay: true }],
        }}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Norte' })).toBeDefined();
    expect(screen.getByText('Losa')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Imprimir o guardar PDF' })).toBeDefined();
    expect(screen.queryByText('63.7%')).toBeNull();
    expect(screen.getByRole('button', { name: /Descargar reporte/ })).toBeDefined();
  });
});

describe('Duspine shell', () => {
  function renderShell(pathname: string) {
    navigation.pathname = pathname;
    return render(
      <AppShell
        projectSwitcher={<span>Selector de prueba</span>}
        notifications={<span>Avisos de prueba</span>}
        navBadges={{ '/alertas': <span>, 3 abiertas</span> }}
        agent={<span>Atajo de prueba</span>}
      >
        <div>Contenido de prueba</div>
      </AppShell>,
    );
  }

  it('renders primary navigation and marks the current route', () => {
    renderShell('/');

    expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toBeDefined();
    // The rail shows icons only until it opens, but every link keeps its name.
    for (const label of ['Dosp', 'Programa', 'Campo', 'Evidencia', 'Alertas']) {
      expect(screen.getAllByRole('link', { name: new RegExp(`^${label}`) }).length).toBeGreaterThan(
        0,
      );
    }
    const homeLinks = screen.getAllByRole('link', { name: 'Dosp' });
    expect(homeLinks.some((link) => link.getAttribute('aria-current') === 'page')).toBe(true);
    const campoLinks = screen.getAllByRole('link', { name: 'Campo' });
    expect(campoLinks.every((link) => link.getAttribute('aria-current') === null)).toBe(true);

    expect(screen.getAllByRole('link', { name: 'Resumen' })).toHaveLength(2);
    expect(screen.queryByRole('link', { name: 'Drive' })).toBeNull();
    const evidencia = screen.getAllByRole('link', { name: 'Evidencia' });
    expect(evidencia.every((link) => link.getAttribute('href') === '/evidencia')).toBe(true);
    expect(screen.getByText('Contenido de prueba')).toBeDefined();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('shows the brand as its name alone and spells Dosp with the orb for its o', () => {
    renderShell('/');

    const rail = screen.getByRole('navigation', { name: 'Navegación principal' }).closest('aside')!;
    // The logo is the word, with no mark beside it.
    const brand = rail.firstElementChild!;
    expect(brand.textContent).toBe('Duspine');
    expect(brand.querySelector('svg, .agent-orb')).toBeNull();
    // Dosp's link has no glyph: the orb, in black and white, is its mark and the o of its name.
    const dosp = within(rail).getByRole('link', { name: 'Dosp' });
    const orbs = [...dosp.querySelectorAll('.agent-orb')];
    expect(dosp.querySelector('svg')).toBeNull();
    expect(orbs).toHaveLength(2);
    expect(orbs.every((orb) => orb.classList.contains('text-ink'))).toBe(true);
  });

  it('boxes the current route’s icon, not its row, and runs grain through the rail labels', () => {
    renderShell('/programa');

    const rail = screen.getByRole('navigation', { name: 'Navegación principal' }).closest('aside')!;
    const tabs = screen.getByRole('navigation', { name: 'Navegación móvil' });
    // Every mark sits in a box, which globals.css shows on the current route (`aria-current`); the
    // row itself takes no fill and no hue, only the text colour.
    for (const nav of [rail, tabs]) {
      const links = within(nav).getAllByRole('link');
      expect(links.every((link) => link.firstElementChild?.classList.contains('nav-box'))).toBe(
        true,
      );
      const current = within(nav).getByRole('link', { name: 'Programa' });
      expect(current.querySelector('.nav-box > svg')).not.toBeNull();
      expect(current.className).not.toMatch(/\bbg-/);
      expect(current.classList.contains('text-ink')).toBe(true);
      expect(within(nav).getByRole('link', { name: 'Campo' }).classList).toContain('text-muted');
    }
    const current = within(rail).getByRole('link', { name: 'Programa' });
    // Every rail label takes a ramp of grain in its letters; no halo is drawn round the marks.
    const labels = [...rail.querySelectorAll('a [data-ramp]')];
    expect(labels).toHaveLength(6);
    expect(labels.every((label) => label.classList.contains('nav-label'))).toBe(true);
    expect(within(current).getByText('Programa').hasAttribute('data-ramp')).toBe(true);
    const canvases = [...rail.querySelectorAll('canvas')];
    expect(canvases.filter((canvas) => !canvas.closest('.agent-orb'))).toHaveLength(0);
    // The wordmark's parts carry the text their grain copies draw.
    const parts = [...rail.querySelectorAll('.brand-grain')].map((part) =>
      part.getAttribute('data-text'),
    );
    expect(parts).toEqual(['D', 'uspine']);
  });

  it('shows counts on navigation links', () => {
    renderShell('/');

    // Desktop rail and mobile tab bar.
    expect(screen.getAllByRole('link', { name: 'Alertas, 3 abiertas' })).toHaveLength(2);
  });

  it('keeps the top bar controls everywhere and floats them without a bar', () => {
    for (const pathname of ['/', '/programa']) {
      renderShell(pathname);
      const banner = screen.getByRole('banner');
      expect(banner.hasAttribute('data-floating')).toBe(true);
      expect(within(banner).getByText('Selector de prueba')).toBeDefined();
      expect(within(banner).getByText('Avisos de prueba')).toBeDefined();
      expect(within(banner).getByText('Espacio local')).toBeDefined();
      cleanup();
    }
  });

  it("holds Dosp's way in, and sets the modules on a ground of their own", () => {
    for (const [pathname, ground] of [
      ['/', 'bg-canvas'],
      ['/programa', 'module-ground'],
    ] as const) {
      const { container } = renderShell(pathname);
      expect(container.firstElementChild?.classList.contains(ground)).toBe(true);
      expect(screen.getByText('Atajo de prueba')).toBeDefined();
      cleanup();
    }
  });
});
