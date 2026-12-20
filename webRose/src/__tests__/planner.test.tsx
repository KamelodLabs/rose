import { it, expect } from 'vitest';
import { screen, render, fireEvent } from '@testing-library/react';
import { Planner } from '../app/operations/planner';
const work = { id: 'planner', name: 'Patio', activities: [], issues: [] };
it('requires a preview before adding a local task and restores a baseline', () => {
  render(<Planner work={work} />);
  fireEvent.click(screen.getByText('Nueva actividad'));
  fireEvent.change(screen.getByLabelText('Nombre de actividad'), { target: { value: 'Colado' } });
  fireEvent.click(screen.getByText('Revisar cambios'));
  fireEvent.click(screen.getByText('Confirmar versión'));
  expect(screen.getByText('Colado')).toBeDefined();
  fireEvent.click(screen.getByText('Restaurar línea base'));
  expect(screen.queryByText('Colado')).toBeNull();
});
