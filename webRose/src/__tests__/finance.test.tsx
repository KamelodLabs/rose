import { it, expect } from 'vitest';
import { screen, render, fireEvent } from '@testing-library/react';
import { Finance } from '../app/operations/finance';
it('separates a submitted estimate from approved production and actual cost', () => {
  render(<Finance work={{ id: 'money', name: 'Patio', activities: [], issues: [] }} />);
  const input = (name: string, value: string) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  input('Concepto', 'Concreto');
  input('Volumen', '10');
  input('Precio unitario', '40');
  fireEvent.click(screen.getByText('Agregar concepto'));
  input('Cantidad ejecutada', '5');
  input('Costo real', '220');
  fireEvent.click(screen.getByText('Enviar a revisión'));
  expect(screen.getByText(/Avance financiero · 0%/)).toBeDefined();
  fireEvent.click(screen.getByText('Aprobar estimación'));
  expect(screen.getByText(/Avance financiero · 50%/)).toBeDefined();
  expect(screen.getByText(/Exceso de costo/)).toBeDefined();
});
