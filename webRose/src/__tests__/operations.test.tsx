import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { reply, validChange, type SharedProject } from '@/shared/continuity/project';
import { valued } from '@/shared/continuity/ledger';
import { respond, Workday } from '@/features/continuity';
const p: SharedProject = {
  id: 'project-1',
  name: 'Torre',
  tasks: [{ id: 'task-01', title: 'Colado', due: '', blocked: false }],
  reports: [],
  documents: [],
  threads: [
    {
      kind: 'Acuerdo',
      id: 'thread-01',
      taskId: 'task-01',
      owner: 'Ana',
      due: '2027-01-01',
      events: [{ action: 'Abrir', author: 'Luis', note: '@Ana revisar losa', date: '2026-12-20' }],
    },
  ],
};
it('keeps accountable decisions scoped to their activity and stages', () => {
  const m = { author: 'Ana', note: 'Listo' };
  expect(reply(p, 'thread-01', 'Verificar cumplimiento', m)).toBe(p);
  const done = reply(p, 'thread-01', 'Cumplir', m);
  expect(done).not.toBe(p);
  expect(validChange({ operation: 'update-1', base: 0, project: done })).toBe(true);
  expect(respond(done, 'decisiones pendientes', 'task-01').body).toContain('revisar losa');
  expect(respond(done, 'propón tareas', 'task-01').body).toContain('Ana');
});
it('converts a contextual proposal once after confirmation', () => {
  const update = vi.fn();
  render(<Workday section="alertas" project={p} update={update} />);
  fireEvent.click(screen.getByText('Proponer tarea con Dosp'));
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Crear actividad'));
  expect(update.mock.calls[0]![0].tasks[1]).toMatchObject({ owner: 'Ana', due: '2027-01-01' });
});
it('distinguishes unreported work from zero and retains original budget', () => {
  const r = {
    taskId: 'task-01',
    unit: 'm',
    quantity: 12,
    price: 2,
    original: 20,
    entries: [{ amount: 7, date: '2026-12-20', reason: 'Firme', kind: 'Compromiso' as const }],
  };
  expect(valued(p, r)).toMatchObject({
    base: 20,
    total: 24,
    committed: 7,
    physical: null,
    financial: null,
  });
});
