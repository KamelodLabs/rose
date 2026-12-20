import { it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { reviseDates, calculate, Workday } from '@/features/continuity';
import { progress } from '@/shared/continuity/calendar';
import { impact } from '@/shared/continuity/workday';
import type { SharedProject } from '@/shared/continuity/project';
const p: SharedProject = {
  name: 'Torre',
  id: 'site-01',
  tasks: [
    { id: 'task-01', title: 'Acero', blocked: false, due: '2027-01-08' },
    {
      id: 'task-02',
      title: 'Colado',
      blocked: false,
      due: '2027-01-08',
      duration: 2,
      after: ['task-01'],
      plan: {
        front: 'Estructura / Nivel 1',
        calendar: 5,
        lags: { 'task-01': 1 },
        quantity: 20,
        unit: 'm²',
      },
    },
  ],
  documents: [],
  reports: [],
};
it('applies working days, link lag, critical path, and uses approved quantities only', () => {
  const revised = reviseDates(p.tasks, p.tasks[0]!);
  expect(revised[1]!.due).toBe('2027-01-13');
  expect(calculate(revised).critical.size).toBe(2);
  expect(impact(revised, revised[0]!, '3 días')).toContain('Holgura: 0');
  const t = revised[1]!;
  expect(progress(p, t, '2027-01-12')).toMatchObject({ planned: 50, actual: null });
  const report = {
    id: 'note-01',
    date: '2027-01-12',
    title: 'Colado',
    taskId: t.id,
    quantity: '5',
    unit: 'm2',
    blocked: false,
    files: [],
    note: 'ok',
  };
  expect(progress({ ...p, reports: [report] }, t, '2027-01-13').actual).toBeNull();
  expect(
    progress(
      {
        ...p,
        reports: [{ ...report, reviews: [{ date: report.date, status: 'Aprobado', note: 'OK' }] }],
      },
      t,
      '2027-01-13',
    ).actual,
  ).toBe(25);
});
it('previews a group shift before applying and permits undo and redo', () => {
  const update = vi.fn();
  const draw = (project: SharedProject) => (
    <Workday section="programa" project={project} update={update} />
  );
  const view = render(draw(p));
  fireEvent.click(screen.getByLabelText('Seleccionar Acero'));
  fireEvent.click(screen.getByLabelText('Seleccionar Colado'));
  fireEvent.change(screen.getByLabelText('Mover días'), { target: { value: '2' } });
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Aplicar a 2'));
  view.rerender(draw(update.mock.calls[0]![0]));
  fireEvent.click(screen.getByText('Deshacer'));
  view.rerender(draw(update.mock.calls[1]![0]));
  fireEvent.click(screen.getByText('Rehacer'));
  expect(update.mock.calls[2]![0].tasks).toEqual(update.mock.calls[0]![0].tasks);
});
