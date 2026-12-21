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
it('keeps long plans readable and makes each subsequent page available', () => {
  const rows = Array.from({ length: 14 }, (_, i) => ({
    name: 'Trabajo ' + (i + 1),
    startDay: i + 1,
    durationDays: 1,
  }));
  render(<Planner work={{ ...work, id: 'long', plan: { title: 'Etapa', days: 14, rows } }} />);
  expect(screen.queryByText('Trabajo 14')).toBeNull();
  fireEvent.click(screen.getByText(/Mostrar más/));
  expect(screen.getByText('Trabajo 14')).toBeDefined();
  expect(screen.getByText('Descargar vista')).toBeDefined();
});

it('uses calendar dates when the work has a start and keeps the schedule relative otherwise', () => {
  render(
    <Planner
      work={{
        ...work,
        id: 'dates',
        plan: { start: '2026-04-01', days: 10, title: 'Proyecto', rows: [] },
      }}
    />,
  );
  fireEvent.click(screen.getByText('Nueva actividad'));
  fireEvent.change(screen.getByLabelText('Nombre de actividad'), { target: { value: 'Pintura' } });
  fireEvent.change(screen.getByLabelText('Inicio de actividad'), {
    target: { value: '2026-04-05' },
  });
  fireEvent.click(screen.getByText('Revisar cambios'));
  expect(screen.getByText(/Pintura · Nueva → 2026-04-05/)).toBeDefined();
});
it('reviews relative Gantt moves before publishing', () => {
  render(
    <Planner
      work={{
        ...work,
        id: 'offsets',
        plan: { title: 'Obra', days: 4, rows: [{ name: 'Patio', startDay: 1, durationDays: 2 }] },
      }}
    />,
  );
  fireEvent.keyDown(screen.getByLabelText('Editar fechas de Patio'), { key: 'ArrowRight' });
  expect((screen.getByLabelText('Día inicial') as HTMLInputElement).value).toBe('2');
  fireEvent.click(screen.getByText('Revisar cambios'));
  expect(screen.getByText(/Patio · Día 1 → Día 2/)).toBeTruthy();
});
it('returns to the filtered timeline after cancelling an edit', () => {
  render(
    <Planner
      work={{
        ...work,
        id: 'preserve',
        plan: { title: 'Patio', days: 1, rows: [{ name: 'Trazo', startDay: 1, durationDays: 1 }] },
      }}
    />,
  );
  const search = screen.getByLabelText('Actividad o responsable');
  fireEvent.change(search, { target: { value: 'Tra' } });
  fireEvent.click(screen.getByLabelText('Editar Trazo'));
  fireEvent.click(screen.getByText('Cancelar edición'));
  expect((screen.getByLabelText('Actividad o responsable') as HTMLInputElement).value).toBe('Tra');
});
it('keeps fractional work durations when moving by one date', () => {
  render(
    <Planner
      work={{
        ...work,
        id: 'partial',
        plan: {
          title: 'Patio',
          days: 1,
          rows: [{ name: 'Trazo', startDay: 1, durationDays: 0.5 }],
        },
      }}
    />,
  );
  fireEvent.keyDown(screen.getByLabelText('Editar fechas de Trazo'), { key: 'ArrowRight' });
  expect((screen.getByLabelText('Duración en días') as HTMLInputElement).value).toBe('0.5');
});
