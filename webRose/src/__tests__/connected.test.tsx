import { render, screen, fireEvent } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Workday } from '@/features/continuity';
import type { SharedProject } from '@/shared/continuity/project';

const project: SharedProject = {
  id: 'tower-001',
  name: 'Torre Norte',
  documents: [],
  tasks: [
    { id: 'task-001', title: 'Colado', due: '', blocked: false },
    { id: 'task-002', title: 'Acero', owner: 'Ana', due: '', blocked: false },
  ],
  reports: [
    {
      id: 'report-001',
      taskId: 'task-001',
      title: 'Colado',
      quantity: '45',
      unit: 'm2',
      note: 'Turno tarde',
      date: '2026-12-20T03:47:51.824Z',
      blocked: false,
      files: [{ name: 'a.png', data: 'YQ==', image: true }],
    },
  ],
};
it('keeps field drafts isolated when switching tasks', () => {
  render(<Workday project={project} update={vi.fn()} section="campo" />);
  const draft = () => screen.getByRole('textbox', { name: 'Nota de campo' });
  const select = (value: string) =>
    fireEvent.change(screen.getByLabelText('Actividad'), { target: { value } });
  fireEvent.change(draft(), { target: { value: 'Borrador local' } });
  select('task-002');
  expect(draft()).toHaveProperty('value', '');
  select('task-001');
  expect(draft()).toHaveProperty('value', 'Borrador local');
});
it('rejects saving an activity changed by another device', () => {
  const update = vi.fn();
  const view = render(<Workday project={project} update={update} section="programa" />);
  fireEvent.click(screen.getByText('Acero'));
  const changed = { ...project, tasks: project.tasks.map((t) => ({ ...t, blocked: true })) };
  view.rerender(<Workday project={changed} update={update} section="programa" />);
  expect(screen.getByText('Guardar actividad').closest('button')).toHaveProperty('disabled', true);
});
it('records a nonblocking incident against the current activity', () => {
  const update = vi.fn();
  render(<Workday project={project} update={update} section="campo" taskId="task-002" />);
  fireEvent.click(screen.getByText('Incidencia'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Nota de campo' }), {
    target: { value: 'Revisar armado' },
  });
  fireEvent.click(screen.getByText('Guardar incidencia'));
  expect(update.mock.calls[0]![0].reports[0]).toMatchObject({
    mode: 'Incidencia',
    unit: 'incidencia',
    taskId: 'task-002',
    blocked: false,
  });
});
it('filters control by review state, not by file type', () => {
  render(<Workday project={project} update={vi.fn()} section="control" />);
  fireEvent.change(screen.getByLabelText('Estado de revisión'), { target: { value: 'Aprobado' } });
  expect(screen.queryByText('Turno tarde')).toBeNull();
});
it('reviews a field record in its source activity with the actual attachment', () => {
  const update = vi.fn();
  render(<Workday project={project} update={update} section="evidencia" />);
  expect(screen.getByText(/Turno tarde/)).toBeTruthy();
  expect(screen.getByAltText('a.png').getAttribute('src')).toBe('data:image/png;base64,YQ==');
  fireEvent.click(screen.getByText('Aprobar'));
  expect(update.mock.calls[0]![0].reports[0].reviews[0].status).toBe('Aprobado');
});
it('updates ownership without touching the other activity', () => {
  const update = vi.fn();
  render(<Workday project={project} update={update} section="programa" />);
  fireEvent.change(screen.getByDisplayValue('Ana'), { target: { value: 'Eva' } });
  fireEvent.blur(screen.getByDisplayValue('Eva'));
  expect(update.mock.calls[0]![0].tasks[1].owner).toBe('Eva');
});
it('moves a weekly reminder to its next date instead of closing it', () => {
  const update = vi.fn();
  const reminder = {
    taskId: 'task-001',
    created: '2026-12-20T03:47:51.824Z',
    date: '2026-12-20',
    body: 'Revisar losa',
    done: false,
    interval: 7,
  };
  render(
    <Workday project={{ ...project, reminders: [reminder] }} update={update} section="alertas" />,
  );
  fireEvent.click(screen.getByRole('checkbox'));
  expect(update.mock.calls[0]![0].reminders[0]).toMatchObject({ done: false, date: '2026-12-27' });
});
