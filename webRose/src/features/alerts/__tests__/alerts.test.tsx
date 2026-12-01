import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { isOpen } from '../model/alert';
import { AlertCount, AlertDigest, AlertNotifications, AlertsPage, getAlerts } from '..';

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

describe('isOpen', () => {
  it('treats anything not resolved as open', () => {
    expect(isOpen({ status: 'Abierta' })).toBe(true);
    expect(isOpen({ status: 'En revisión' })).toBe(true);
    expect(isOpen({ status: 'Resuelta' })).toBe(false);
  });
});

describe('alerts components', () => {
  it('shows at most three open alerts in the composer menu', async () => {
    const alerts = await getAlerts();
    render(<AlertNotifications alerts={alerts} />);

    expect(screen.getByLabelText('Alertas abiertas: 3')).toBeDefined();
    expect(screen.queryByText('Cuadrilla 7 sin check-in en acceso norte')).toBeNull();
  });

  it('counts open alerts for the navigation and disappears when none are left', async () => {
    const alerts = await getAlerts();
    const { container, rerender } = render(<AlertCount alerts={alerts} />);
    expect(screen.getByText(', 3 abiertas')).toBeDefined();

    rerender(<AlertCount alerts={alerts.map((alert) => ({ ...alert, status: 'Resuelta' }))} />);
    expect(container.textContent).toBe('');
  });

  it('digests the two most recent open alerts', async () => {
    render(<AlertDigest alerts={await getAlerts()} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('splits the page into active and resolved alerts', async () => {
    const alerts = await getAlerts();
    render(<AlertsPage alerts={alerts} />);

    expect(screen.getByText('3 activas')).toBeDefined();
    expect(screen.getByText('2 cerradas')).toBeDefined();
  });
});
