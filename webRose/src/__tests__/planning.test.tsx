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
  expect(screen.queryByLabelText('Mover días')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Editar selección' }));
  fireEvent.change(screen.getByLabelText('Mover días'), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Editar selección' }));
  expect((screen.getByLabelText('Mover días') as HTMLInputElement).value).toBe('0');
  fireEvent.change(screen.getByLabelText('Mover días'), { target: { value: '2' } });
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Aplicar cambios'));
  view.rerender(draw(update.mock.calls[0]![0]));
  fireEvent.click(screen.getByText('Deshacer'));
  view.rerender(draw(update.mock.calls[1]![0]));
  fireEvent.click(screen.getByText('Rehacer'));
  expect(update.mock.calls[2]![0].tasks).toEqual(update.mock.calls[0]![0].tasks);
});

it('collapses a parent without hiding unrelated activities or forgetting a folded child', () => {
  render(<Workday section="programa" project={p} update={vi.fn()} />);
  const toggle = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name: name + ' Cerradas 0/1' }));
  toggle('Estructura / Nivel 1');
  toggle('Estructura');
  expect(screen.queryByText('Nivel 1')).toBeNull();
  expect(screen.getByText('Acero')).toBeTruthy();
  toggle('Estructura');
  expect(screen.queryByText('Colado')).toBeNull();
  toggle('Estructura / Nivel 1');
  expect(screen.getByText('Colado')).toBeTruthy();
});

it('rejects a propagated finish beyond the deadline and an early working start', () => {
  const second = p.tasks[1]!;
  const limit = (deadline: string, notBefore: string) =>
    reviseDates(
      [p.tasks[0]!, { ...second, plan: { ...second.plan, deadline, notBefore } }],
      p.tasks[0]!,
    );
  expect(() => limit('2027-01-12', '')).toThrow(/13 ene 2027/);
  expect(() => limit('2027-01-13', '2027-01-13')).toThrow(/Inicio propuesto/);
  expect(limit('2027-01-13', '2027-01-12')[1]?.due).toBe('2027-01-13');
});

it('follows a reversed 5000-row chain without recursion and refuses cycles', () => {
  const base = p.tasks[0]!;
  const rows = Array.from({ length: 5000 }, (_, i) => ({
    ...base,
    id: 'link' + i,
    title: 'Eje ' + i,
    due: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    duration: 1,
    plan: { calendar: 7 as const },
    after: i ? ['link' + (i - 1)] : [],
  })).reverse();
  const source = rows[4999]!;

  const answer = impact(rows, source, '2 días');
  expect(answer).toContain('se desplazaría 2 días');
  expect(answer.length).toBeLessThan(600);
  source.after = ['link4999'];
  expect(impact(rows, source, '2 días')).toContain('Revisa fechas');
});
