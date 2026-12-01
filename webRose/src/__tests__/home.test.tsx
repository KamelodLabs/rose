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

import HomePage from '@/app/page';
import ResumenPage from '@/app/resumen/page';
import { AppShell } from '@/shared/ui/app-shell';

describe('Duspine home', () => {
  it('opens on a one-line reading, without a dashboard in the conversation', async () => {
    render(await HomePage());

    expect(screen.getByRole('heading', { level: 1, name: 'Hola, Uziel.' })).toBeDefined();
    expect(screen.getByRole('img', { name: /Asistente de obra/ })).toBeDefined();
    expect(screen.getByText(/Revisé el corte de las 09:42/)).toBeDefined();
    expect(screen.getByText('2 hitos en riesgo').tagName).toBe('STRONG');
    expect(screen.queryByText('63.7%')).toBeNull();
    expect(screen.getByRole('link', { name: /Ver resumen/ })).toBeDefined();
    const colado = screen.getByRole('button', { name: 'Colado N-04' });
    expect(colado.getAttribute('title')).toBe('Explica qué falta en el colado N-04');
    expect(screen.queryByRole('heading', { name: 'Indicadores del corte' })).toBeNull();
    // The composer holds the question and the send button, nothing else.
    const composer = screen.getByRole('textbox', { name: 'Pregunta al asistente' }).closest('form');
    expect(
      within(composer!)
        .getAllByRole('button')
        .map((button) => button.ariaLabel),
    ).toEqual(['Enviar pregunta']);
  });
});

describe('Duspine overview', () => {
  it('composes the dashboard from every feature', async () => {
    render(await ResumenPage());

    expect(screen.getByRole('heading', { level: 1, name: 'Resumen de obra' })).toBeDefined();
    expect(screen.getAllByText('63.7%').length).toBeGreaterThan(0);
    expect(screen.getByRole('img', { name: /Curva S de avance/ })).toBeDefined();
    expect(screen.getByRole('heading', { name: 'Ruta crítica' })).toBeDefined();
    expect(screen.getByText('Resumen de bitácora')).toBeDefined();
    expect(screen.getByRole('table', { name: /Obras activas/ })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Ver programa' })).toBeDefined();
    expect(screen.getByText(/Datos locales de demostración/)).toBeDefined();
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
      >
        <div>Contenido de prueba</div>
      </AppShell>,
    );
  }

  it('renders primary navigation and marks the current route', () => {
    renderShell('/');

    expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toBeDefined();
    // The rail shows icons only until it opens, but every link keeps its name.
    for (const label of ['Dosp', 'Resumen', 'Programa', 'Campo', 'Drive', 'Alertas']) {
      expect(screen.getAllByRole('link', { name: new RegExp(`^${label}`) }).length).toBeGreaterThan(
        0,
      );
    }
    const homeLinks = screen.getAllByRole('link', { name: 'Dosp' });
    expect(homeLinks.some((link) => link.getAttribute('aria-current') === 'page')).toBe(true);
    const resumenLinks = screen.getAllByRole('link', { name: 'Resumen' });
    expect(resumenLinks.every((link) => link.getAttribute('aria-current') === null)).toBe(true);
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

  it('shows counts on navigation links', () => {
    renderShell('/');

    // Desktop rail and mobile tab bar.
    expect(screen.getAllByRole('link', { name: 'Alertas, 3 abiertas' })).toHaveLength(2);
  });

  it('keeps the top bar controls everywhere and floats them without a bar on the home', () => {
    for (const [pathname, floating] of [
      ['/', true],
      ['/programa', false],
    ] as const) {
      renderShell(pathname);
      const banner = screen.getByRole('banner');
      expect(banner.hasAttribute('data-floating')).toBe(floating);
      expect(within(banner).getByText('Selector de prueba')).toBeDefined();
      expect(within(banner).getByText('Avisos de prueba')).toBeDefined();
      expect(within(banner).getByText('Modo demo')).toBeDefined();
      cleanup();
    }
  });
});
