import { it, expect } from 'vitest';
import { screen, render, fireEvent } from '@testing-library/react';
import { Control } from '../app/operations/control';
it('prevents approval before completing the inspection and preserves a trace', () => {
  render(<Control work={{ id: 'ctrl', name: 'Patio', activities: [], issues: [] }} />);
  fireEvent.change(screen.getByLabelText('Asunto'), { target: { value: 'Cimbra' } });
  fireEvent.change(screen.getByLabelText('Puntos de revisión'), { target: { value: 'Aplomado' } });
  fireEvent.click(screen.getByText('Abrir seguimiento'));
  const approve = screen.getByText('Aprobar');
  expect(approve.hasAttribute('disabled')).toBe(true);
  fireEvent.click(screen.getByLabelText('Aplomado'));
  fireEvent.change(screen.getByLabelText('Respuesta o comentario'), {
    target: { value: 'En sitio' },
  });
  fireEvent.click(approve);
  expect(screen.getByText(/En sitio/)).toBeDefined();
  expect(screen.getByText('Reabrir')).toBeDefined();
  expect(screen.getByText(/Administración · Aprobado/)).toBeDefined();
});
