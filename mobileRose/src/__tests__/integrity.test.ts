import { initial, createProject, changeTask, finish } from '@/shared/workspace/model';
import { propose, transition, entries } from '@/shared/workspace/agent';
import { reviewReport } from '@/shared/workspace/operations';
import { parseSchedule, handoff } from '@/shared/workspace/handoff';
const base = createProject(initial, 'Sur', 'Colado');
it('exports only business data and previews valid schedules', () => {
  const visit = transition(propose(base, 'visita', 'Turno noche'), 0, 'confirmed');
  expect(JSON.parse(handoff(visit.projects[0]!)).visits[0].note).toBe('Turno noche');
  expect(parseSchedule('Tarea,Fecha\nRevisión,2027-03-01', base.projects[0]!)).toHaveLength(1);
  expect(() => parseSchedule('Tarea,Fecha\nColado,2027-03-01', base.projects[0]!)).toThrow();
  expect(() => parseSchedule('Tarea,Fecha\nAcero,2027-02-29', base.projects[0]!)).toThrow();
});
it('prevents self approval and read-only mutations', () => {
  const report = finish(changeTask(base, { quantity: '1', unit: 'm', note: 'Inspección' }));
  const id = report.projects[0]!.reports[0]!.date;
  expect(reviewReport(report, id, 'Aprobado', 'OK')).toBe(report);
  const member = transition(
    transition(propose(report, 'equipo', 'Ana'), 0, 'confirmed'),
    0,
    'done',
  );
  const viewer = { ...member, actor: 0 };
  expect(changeTask(viewer, { note: 'otro' })).toBe(viewer);
  expect(propose(viewer, 'fecha', 'reprogramar')).toBe(viewer);
  expect(entries(viewer.projects[0]!)).toHaveLength(1);
});
