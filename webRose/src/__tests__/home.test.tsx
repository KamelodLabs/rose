import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const navigation = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams('vista=costos'),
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
  it('opens with an architectural drawing and a first project action', async () => {
    render(<Desk work={null} welcome={<button>Crear obra</button>} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Tu primera obra' })).toBeDefined();
    expect(screen.getByRole('img', { name: /Estructura/ })).toBeDefined();
    expect(screen.getByRole('img', { name: 'Dosp' })).toBeDefined();
    expect(screen.getByText('Crear obra')).toBeDefined();
    expect(screen.queryByText('Primera obra')).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Pregunta al asistente' })).toBeNull();
  });
  it('exposes only usable composer actions inside an active workspace', () => {
    render(<Desk work={{ id: 'current', name: 'Norte', activities: [], issues: [] }} />);
    expect(screen.getByRole('img', { name: /Asistente de obra/ })).toBeDefined();
    expect(document.querySelector('.grain-horizon')).toBeTruthy();
    expect(document.querySelector('.composer-grain')).toBeTruthy();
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
    expect(screen.getByRole('link', { name: /INC-001/ }).getAttribute('href')).toBe(
      '/evidencia?incidencia=1',
    );
    expect(screen.getByText('Losa')).toBeDefined();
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

  it('anchors the brand and separates operations from personal settings', () => {
    renderShell('/programa');
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
    expect(within(nav).getByText('Operación')).toBeDefined();
    expect(within(nav).getByRole('link', { name: 'Programa' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(screen.getByRole('link', { name: 'Duspine' }).querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('link', { name: /Mi espacio/ }).getAttribute('href')).toBe(
      '/resumen?vista=equipo',
    );
  });
  it('marks the selected management view independently from the overview', () => {
    renderShell('/resumen');
    const index = screen.getByRole('navigation', { name: 'Navegación principal' });
    expect(within(index).getByRole('link', { name: 'Costos' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(within(index).getByRole('link', { name: 'Resumen' }).hasAttribute('aria-current')).toBe(
      false,
    );
  });
  it('provides management destinations in the phone menu directly from Dosp', () => {
    renderShell('/');
    const menu = screen.getByRole('button', { name: 'Menú de obra' });
    const dialog = document.querySelector('dialog.workspace-menu') as HTMLDialogElement;
    dialog.showModal = () => dialog.setAttribute('open', '');
    fireEvent.click(menu);
    for (const [label, area] of [
      ['Archivos', 'archivos'],
      ['Control', 'control'],
      ['Costos', 'costos'],
      ['Perfil y equipo', 'equipo'],
    ] as const) {
      expect(within(dialog).getByRole('link', { name: label }).getAttribute('href')).toBe(
        '/resumen?vista=' + area,
      );
    }
  });
  it('shows counts on navigation links', () => {
    renderShell('/');

    // Desktop rail and mobile tab bar.
    expect(screen.getAllByRole('link', { name: 'Alertas, 3 abiertas' })).toHaveLength(2);
  });

  it('keeps the top bar controls everywhere and shows the workspace context', () => {
    for (const pathname of ['/', '/programa']) {
      renderShell(pathname);
      const banner = screen.getByRole('banner');
      expect(banner.classList.contains('site-bar')).toBe(true);
      expect(within(banner).getByText('Selector de prueba')).toBeDefined();
      expect(within(banner).getByText('Avisos de prueba')).toBeDefined();
      expect(within(banner).getByText('Obra')).toBeDefined();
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
