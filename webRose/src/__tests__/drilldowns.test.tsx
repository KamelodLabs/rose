import { render, screen, fireEvent, within } from '@testing-library/react';
import { it, expect } from 'vitest';
import { Desk } from '../app/desk';
import { Overview } from '../app/resumen/overview';
import { Planner } from '../app/operations/planner';

const work = {
  id: 'scope',
  name: 'Sur',
  issues: [],
  activities: [
    { name: 'Zapata', program: 'Obra', underWay: true, critical: false },
    { name: 'Cubierta', program: 'Obra', underWay: false, critical: true },
  ],
};
it.each(['Dosp', 'Resumen'])(
  'owns native Escape and restores focus before removing the %s modal',
  (page) => {
    render(page === 'Dosp' ? <Desk work={work} /> : <Overview work={work} />);
    const trigger = screen.getByRole('button', {
      name: page === 'Dosp' ? /2 actividades vigentes/ : /Programadas hoy/,
    });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog');
    within(dialog).getByRole('button', { name: 'Cerrar' }).focus();
    const escape = new Event('cancel', { cancelable: true });
    fireEvent(dialog, escape);
    expect(escape.defaultPrevented).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  },
);
it('opens the exact metric scope and restores focus to its origin', () => {
  render(<Overview work={work} />);
  const trigger = screen.getByRole('button', { name: /Programadas hoy/ });
  fireEvent.click(trigger);
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByText('Zapata')).toBeDefined();
  expect(dialog.queryByText('Cubierta')).toBeNull();
  fireEvent.click(dialog.getByRole('button', { name: 'Cerrar' }));
  expect(document.activeElement).toBe(trigger);
});
it('preserves schedule filters when switching between table and Gantt', () => {
  render(
    <Planner
      work={{
        ...work,
        plan: {
          title: 'Obra',
          days: 2,
          rows: [
            { name: 'Zapata', startDay: 1, durationDays: 1 },
            { name: 'Cubierta', startDay: 2, durationDays: 1, after: ['0'] },
          ],
        },
      }}
    />,
  );
  fireEvent.click(screen.getByText('Lista'));
  fireEvent.change(screen.getByLabelText('Filtrar actividades'), {
    target: { value: 'Con predecesoras' },
  });
  expect(within(screen.getByRole('table')).getByText('Cubierta')).toBeDefined();
  fireEvent.click(screen.getByText('Gantt'));
  expect(screen.queryByText('Zapata')).toBeNull();
});
