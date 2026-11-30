import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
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

import { OverviewPage } from '@/features/overview';
import { AppShell } from '@/shared/ui/app-shell';

describe('Duspine overview', () => {
  it('renders the dashboard, curve and active projects', () => {
    render(<OverviewPage />);

    expect(screen.getByRole('heading', { level: 1, name: 'Resumen de obra' })).toBeDefined();
    expect(screen.getAllByText('63.7%').length).toBeGreaterThan(0);
    expect(screen.getByRole('img', { name: /Curva S de avance/ })).toBeDefined();
    expect(screen.getByRole('table', { name: /Obras activas/ })).toBeDefined();
    expect(screen.getByRole('link', { name: 'Ver programa' })).toBeDefined();
    expect(screen.getByText(/Datos locales de demostración/)).toBeDefined();
  });
});

describe('Duspine shell', () => {
  it('renders primary navigation and marks the current route', () => {
    render(
      <AppShell>
        <div>Contenido de prueba</div>
      </AppShell>,
    );

    expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toBeDefined();
    const resumenLinks = screen.getAllByRole('link', { name: 'Resumen' });
    expect(resumenLinks.some((link) => link.getAttribute('aria-current') === 'page')).toBe(true);
    expect(screen.getByLabelText('Proyecto activo')).toBeDefined();
    expect(screen.getByText('Contenido de prueba')).toBeDefined();
  });
});
