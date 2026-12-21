import { it, expect, vi } from 'vitest';
import { screen, render, fireEvent } from '@testing-library/react';
import { MonitorReply, ReportReply, Workday, respond } from '@/features/continuity';
import { correctPeriod, advance, period, reviewPeriod } from '@/shared/continuity/workday';
import type { SharedProject } from '@/shared/continuity/project';
const p: SharedProject = {
  name: 'Torre',
  id: 'site-01',
  documents: [],
  tasks: [
    { id: 'task-01', title: 'Acero', due: '2026-12-20', owner: 'Ana', blocked: true },
    {
      id: 'task-02',
      title: 'Colado',
      due: '2026-12-23',
      duration: 2,
      after: ['task-01'],
      blocked: false,
    },
  ],
  reports: [
    {
      id: 'note-01',
      date: '2026-12-20T12:00:00Z',
      mode: 'Incidencia',
      title: 'Acero',
      taskId: 'task-01',
      files: [],
      blocked: true,
      note: 'Falta grúa',
      quantity: '1',
      unit: 'incidencia',
      authorId: 'ana-001',
      authorName: 'Ana',
      issue: { blocks: true, events: [] },
    },
  ],
};
const ana = { name: 'Ana', id: 'ana-001', role: 'field' as const };
it('cites only the active blocking incident', () => {
  const later = {
    ...p.reports[0]!,
    id: 'note-02',
    date: '2026-12-21',
    issue: { blocks: false, events: [] },
  };
  expect(respond({ ...p, reports: [later, ...p.reports] }, 'Impacto Acero', '').reportId).toBe(
    'note-01',
  );
});
const supervisor = {
  author: 'Luis',
  authorId: 'luis-001',
  reason: 'Verificado',
  owner: 'Ana',
  due: '2026-12-21',
  priority: 'Alta' as const,
};
it('records assignment, correction and independent verification; reopening restores blocking', () => {
  const reviewed = advance(p, 'note-01', 'Revisar', supervisor);
  expect(advance(reviewed, 'note-01', 'Cerrar', supervisor)).toBe(reviewed);
  const action = advance(reviewed, 'note-01', 'Atender', {
    ...supervisor,
    author: 'Ana',
    authorId: 'ana-001',
    role: 'field',
  });
  const checked = advance(action, 'note-01', 'Verificar', supervisor);
  expect(checked.tasks[0]!.blocked).toBe(true);
  const closed = advance(checked, 'note-01', 'Cerrar', supervisor);
  expect(closed.tasks[0]!.blocked).toBe(false);
  const reopened = advance(closed, 'note-01', 'Reabrir', supervisor);
  expect(reopened.tasks[0]!.blocked).toBe(true);
  expect(reopened.reports[0]!.issue!.events).toHaveLength(5);
});
it('prevents field self-approval and quantifies schedule risk from the cited incident', () => {
  render(<Workday section="control" project={p} member={ana} update={vi.fn()} />);
  expect(screen.queryByText('Aprobar')).toBeNull();
  const turn = respond(p, 'Impacto de retrasar Acero 3 días', '');
  expect(turn.body).toContain('Colado');
  expect(turn.body).toContain('Holgura: 1');
  expect(turn.body).toContain('2 días');
  expect(turn.reportId).toBe('note-01');
});
it('creates immutable period versions, reviews with a reason and links the actual record', () => {
  const first = period(p, '2026-12-19', '2026-12-21');
  const next = period(first, '2026-12-19', '2026-12-21');
  expect(next.digests![0]!.version).toBe(2);
  const reviewed = reviewPeriod(next, next.digests![0]!.id, 'Aprobado', supervisor);
  expect(reviewed.digests![0]!.decision?.author).toBe('Luis');
  render(<Workday section="resumen" project={reviewed} update={vi.fn()} />);
  fireEvent.click(screen.getByText(/Informe · v2/));
  expect(
    screen.getAllByRole('link').some((l) => l.getAttribute('href') === '/evidencia#note-01'),
  ).toBe(true);
});

it('filters assignments across pages and updates the selected activity, not its visible index', () => {
  const tasks = Array.from({ length: 5000 }, (_, i) => ({
    ...p.tasks[0]!,
    id: 'activity-' + i,
    title: 'Losa ' + i,
  }));
  const update = vi.fn();
  render(<Workday section="equipo" project={{ ...p, tasks }} update={update} />);
  expect(screen.queryByText('Losa 4999')).toBeNull();
  fireEvent.change(screen.getByLabelText('Buscar asignaciones'), {
    target: { value: 'Losa 4999' },
  });
  const select = screen.getByText('Losa 4999').closest('label')!.querySelector('select')!;
  fireEvent.change(select, { target: { value: '' } });
  const saved = update.mock.calls[0]![0] as SharedProject;
  expect(saved.tasks[4999]!.owner).toBeUndefined();
  expect(saved.tasks[0]!.owner).toBe('Ana');
});

it('models a spoken delay without publishing dates', () => {
  const before = JSON.stringify(p.tasks);
  const result = respond(p, '¿Si Acero se retrasa dos días, qué cambia?', '');
  expect(result.body).toContain('se retrasa 2 d');
  expect(result.body).toContain('1 día.');
  expect(respond(p, 'Si Acero se retrasa una semana', '').body).toContain('Indica el retraso');
  expect(JSON.stringify(p.tasks)).toBe(before);
});

it('only links evidence with files from this activity', () => {
  const reviewed = advance(p, 'note-01', 'Revisar', supervisor);
  const decision = {
    author: 'Ana',
    authorId: ana.id,
    role: ana.role,
    reason: 'Recibido',
    evidenceId: 'proof-01',
  };
  const photo = {
    ...p.reports[0]!,
    id: 'proof-01',
    mode: 'Evidencia' as const,
    files: [{ name: 'a.jpg', image: true, data: 'photo' }],
  };
  for (const row of [
    { ...photo, taskId: 'other' },
    { ...photo, files: [] },
  ]) {
    const site = { ...reviewed, reports: [...reviewed.reports, row] };
    expect(advance(site, 'note-01', 'Atender', decision)).toBe(site);
  }
  const site = { ...reviewed, reports: [...reviewed.reports, photo] };
  const next = advance(site, 'note-01', 'Atender', decision);
  expect(next.reports[0]?.issue?.events.at(-1)?.evidenceId).toBe(photo.id);
  const closed = advance(
    advance(next, 'note-01', 'Verificar', supervisor),
    'note-01',
    'Cerrar',
    supervisor,
  );
  const result = respond(closed, 'Estado de incidencia en Acero', '');
  expect(result.reportId).toBe('note-01');
  expect(result.body).toContain('Cerrada · Luis · Verificado');
  expect(result.body).toContain('Revisión de evidencia: Pendiente');
  expect(respond(closed, 'Impacto Acero', '').reportId).toBeUndefined();
});

it('retains the returned report and attributes one correction to its reviewer', () => {
  const first = period(p, '2026-12-19', '2026-12-21');
  const id = first.digests![0]!.id;
  expect(correctPeriod(first, id, supervisor)).toBe(first);
  const returned = reviewPeriod(first, id, 'Devuelto', supervisor);
  expect(correctPeriod(returned, id, { ...supervisor, role: 'reader' })).toBe(returned);
  const corrected = correctPeriod(returned, id, supervisor);
  expect(corrected.digests![0]?.correction).toMatchObject({
    source: id,
    version: 1,
    note: supervisor.reason,
  });
  expect(corrected.digests![1]).toBe(returned.digests![0]);
  expect(correctPeriod(corrected, id, supervisor)).toBe(corrected);
});

it('revalidates the source snapshot before creating a version through Dosp', () => {
  const turn = respond(p, 'Prepara el informe del 2026-12-20', '');
  expect(turn.kind).toBe('informe');
  const project = { ...p, turns: [turn] };
  const update = vi.fn();
  const element = (site: SharedProject) => (
    <ReportReply project={site} turn={turn} update={update} />
  );
  const view = render(element(project));
  fireEvent.click(screen.getByText('Vista previa del informe'));
  fireEvent.change(screen.getByLabelText('Síntesis del informe'), {
    target: { value: 'Falta la grúa' },
  });
  const revised = {
    ...project,
    reports: project.reports.map((r) => ({ ...r, note: 'Dato nuevo' })),
  };
  view.rerender(element(revised));
  fireEvent.click(screen.getByText('Enviar a revisión'));
  expect(update).not.toHaveBeenCalled();
  expect(screen.getByRole('alert').textContent).toContain('fuentes cambiaron');
  fireEvent.click(screen.getByText('Vista previa del informe'));
  fireEvent.click(screen.getByText('Enviar a revisión'));
  expect(update.mock.calls[0]![0].digests[0]).toMatchObject({
    request: turn.created,
    summary: 'Falta la grúa',
    version: 1,
  });
});

it('saves a Dosp report without publishing and detects another editor resuming it', () => {
  const turn = respond(p, 'Prepara el informe del 2026-12-20', 'task-01');
  const update = vi.fn();
  const element = (t: typeof turn) => (
    <ReportReply project={{ ...p, turns: [t] }} turn={t} update={update} />
  );
  const view = render(element(turn));
  fireEvent.click(screen.getByText('Vista previa del informe'));
  fireEvent.change(screen.getByLabelText('Síntesis del informe'), {
    target: { value: 'Pendiente de campo' },
  });
  fireEvent.click(screen.getByText('Guardar borrador en Dosp'));
  const site = update.mock.calls[0]![0];
  expect(site.digests).toBeUndefined();
  expect(site.turns[0]).toMatchObject({
    status: 'paused',
    reportDraft: { from: '2026-12-20', summary: 'Pendiente de campo', focusTask: 'task-01' },
  });
  view.rerender(
    element({
      ...site.turns[0],
      reportDraft: {
        ...site.turns[0].reportDraft,
        at: '2027-04-03T09:00:00Z',
        summary: 'Desde el teléfono',
      },
    }),
  );
  fireEvent.click(screen.getByText('Enviar a revisión'));
  expect(update).toHaveBeenCalledTimes(1);
  expect(screen.getByText('Conservar ambas notas')).toBeTruthy();
  fireEvent.click(screen.getByText('Cargar última versión'));
  fireEvent.click(screen.getByText('Vista previa del informe'));
  expect(screen.getByDisplayValue('Desde el teléfono')).toBeTruthy();
});

it('only activates supported tracking after review and links the live program', () => {
  const turn = respond(p, 'Avísame si se bloquea Acero', '');
  expect(turn.kind).toBe('meta');
  const update = vi.fn();
  const view = render(
    <MonitorReply project={{ ...p, turns: [turn] }} turn={turn} update={update} />,
  );
  expect(screen.getByText('1 por atender')).toBeTruthy();
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Activar seguimiento'));
  const active = update.mock.calls[0]![0];
  expect(active.tasks).toBe(p.tasks);
  expect(active.turns[0].monitor.log[0]).toMatchObject({
    device: 'web',
    count: 1,
    status: 'confirmed',
  });
  const other = respond(p, 'Avísame si llueve', '');
  view.rerender(<MonitorReply project={{ ...p, turns: [other] }} turn={other} update={update} />);
  fireEvent.click(screen.getByText('Activar seguimiento'));
  expect(update).toHaveBeenCalledTimes(1);
});

it.each(['cambia el responsable', 'se desbloquea Acero', 'hay bloqueos y retrasos'])(
  'asks for clarification when %s',
  (phrase) => {
    expect(respond(p, 'Avísame si ' + phrase, '').monitor?.rule).toBe('Elige una condición');
  },
);

it('previews program risks before starting a review', () => {
  expect(respond(p, 'Audita el programa', '')).toMatchObject({
    status: 'review',
    scope: 'project',
    audit: { counts: [] },
  });
});
