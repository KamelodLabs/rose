import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import RouteError from '../app/error';
import NotFound from '../app/not-found';

it('offers the actual overview and schedule for a missing page', () => {
  render(<NotFound />);
  expect(screen.getByRole('link', { name: 'Ir al resumen' }).getAttribute('href')).toBe('/resumen');
  expect(screen.getByRole('link', { name: 'Ver programa' }).getAttribute('href')).toBe('/programa');
});

it('retries a failed view and offers Dosp without exposing internal errors', () => {
  const retry = vi.fn();
  render(<RouteError error={new Error('private details')} retry={retry} />);
  expect(screen.getByRole('alert').textContent).not.toMatch(/private details|apiRose/);
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(retry).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('link', { name: 'Volver a Dosp' }).getAttribute('href')).toBe('/');
});
