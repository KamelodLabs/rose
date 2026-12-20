import {
  identify,
  publishable,
  receive,
  stageUpload,
  ackUpload,
  reconcile,
} from '@/shared/workspace/continuity';
import {
  createProject,
  initial,
  finish,
  changeTask,
  decode,
  sourceReports,
} from '@/shared/workspace/model';
import { selectProfile } from '@/shared/workspace/coordination';
import { reviewReport } from '@/shared/workspace/operations';
const start = identify(createProject(initial, 'Torre Norte', 'Acero'));
it('replays the exact operation after losing its response and retains later work', () => {
  const flight = stageUpload(start.projects[0]!);
  const more = { ...flight, name: 'Renombrada' };
  const restored = decode(JSON.stringify({ ...start, projects: [more] })).projects[0]!;
  expect(stageUpload(restored).outbox?.operation).toBe(flight.outbox!.operation);
  expect(restored.outbox!.snapshot.name).toBe('Torre Norte');
  const ack = ackUpload(restored, 1);
  expect(ack.name).toBe('Renombrada');
  expect(ack.outbox).toBeUndefined();
  expect(reconcile(ack, 1)).toBe('push');
});
it('lets Ana log a field incident, not approve it or change dates; survives an activity rename', () => {
  const raw = publishable(start.projects[0]!, String);
  const field = receive(
    undefined,
    { project: { ...raw, members: [{ id: 'ana-001', name: 'Ana', role: 'field' }] }, version: 1 },
    String,
    String,
  );
  const ana = selectProfile({ ...start, projects: [field] }, 0, 'field');
  expect(changeTask(ana, { due: '2027-01-01' })).toBe(ana);
  const saved = identify(finish(changeTask(ana, { mode: 'Incidencia', note: 'Grúa detenida' })));
  const report = saved.projects[0]!.reports[0]!;
  expect(reviewReport(saved, report.date, 'Aprobado', 'Revisado')).toBe(saved);
  const project = publishable(saved.projects[0]!, String);
  expect(project.reports[0]?.authorId).toBe('ana-001');
  project.tasks[0]!.title = 'Estructura';
  const changed = receive(undefined, { project, version: 3 }, String, String);
  expect(sourceReports(changed, 'estado')[0]?.note).toBe('Grúa detenida');
});
