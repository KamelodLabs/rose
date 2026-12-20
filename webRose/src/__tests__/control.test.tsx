import { it, expect } from 'vitest';
import { screen, render, fireEvent } from '@testing-library/react';
import { Control } from '../app/operations/control';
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
