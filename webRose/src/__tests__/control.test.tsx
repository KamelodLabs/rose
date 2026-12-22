import { it, expect } from 'vitest';
import { screen, render, fireEvent, waitFor } from '@testing-library/react';
import { Control } from '../app/operations/control';
it('opens and focuses a deep-linked ticket after hydration and on hash navigation', async () => {
  const rows = ['uno', 'dos'].map((id) => ({
    id,
    subject: id,
    kind: 'Acuerdo',
    checks: [],
    done: [],
    closed: false,
    history: [],
  }));
  localStorage.setItem('duspine/ops/v1/control/links', JSON.stringify(rows));
  const original = location.href;
  try {
    history.replaceState(null, '', '#dos');
    render(<Control work={{ id: 'links', name: 'Sitio', activities: [], issues: [] }} />);
    const focused = (id: string) => {
      const node = document.getElementById(id);
      expect(node?.hasAttribute('open')).toBe(true);
      expect(document.activeElement).toBe(node?.querySelector('summary'));
    };
    await waitFor(() => focused('dos'));
    history.replaceState(null, '', '#uno');
    fireEvent(window, new HashChangeEvent('hashchange'));
    await waitFor(() => focused('uno'));
  } finally {
    history.replaceState(null, '', original);
  }
});
it('prevents approval before completing the inspection and preserves a trace', () => {
  render(<Control work={{ id: 'ctrl', name: 'Patio', activities: [], issues: [] }} />);
  fireEvent.click(screen.getByText('Nuevo seguimiento'));
  fireEvent.click(screen.getByText('Concreto'));
  fireEvent.click(screen.getByText('Añadir punto'));
  fireEvent.change(screen.getByLabelText('Asunto'), { target: { value: 'Cimbra' } });
  fireEvent.change(screen.getByLabelText('Punto 4'), { target: { value: 'Aplomado' } });
  fireEvent.click(screen.getByText('Abrir seguimiento'));
  const approve = screen.getByText('Aprobar');
  expect(approve.hasAttribute('disabled')).toBe(true);
  for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box);
  expect(screen.getByLabelText('Aplomado')).toBeDefined();
  fireEvent.change(screen.getByLabelText('Respuesta o comentario'), {
    target: { value: 'En sitio' },
  });
  fireEvent.click(approve);
  expect(screen.getByText(/En sitio/)).toBeDefined();
  expect(screen.getByText('Reabrir')).toBeDefined();
  expect(screen.getByText(/Administración · Aprobado/)).toBeDefined();
});
