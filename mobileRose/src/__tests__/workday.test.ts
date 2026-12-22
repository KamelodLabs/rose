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
  answer,
  sourceReports,
} from '@/shared/workspace/model';
import { selectProfile } from '@/shared/workspace/coordination';
import { correctPeriod, reviewPeriod, advance, period, impact } from '@/shared/workspace/workday';
import { reviewReport } from '@/shared/workspace/operations';
const start = identify(createProject(initial, 'Torre Norte', 'Acero'));
it('backfills legacy identity consistently and isolates same-time reviews', () => {
  const source = publishable(start.projects[0]!, String);
  const member = { name: 'Ana', role: 'reviewer' as const };
  const row = finish(
    changeTask(start, { mode: 'Evidencia', files: [{ uri: 'file:1', name: 'a', image: true }] }),
  ).projects[0]!.reports[0]!;
  const site = receive(
    undefined,
    { project: { ...source, members: [member] }, version: 1 },
    String,
    String,
  );
  const p = {
    ...site,
    reports: [
      { ...row, reportId: 'note-01' },
      { ...row, reportId: 'note-02' },
    ],
  };
  expect(p.members?.[0]?.id).toBe('legacy:Ana');
  const reviewer = selectProfile({ ...start, projects: [p] }, 0, 'reviewer');
  expect(reviewReport(reviewer, row.date, 'Aprobado', 'ok')).toBe(reviewer);
  const result = reviewReport(reviewer, 'note-02', 'Aprobado', 'ok');
  expect(result.projects[0]!.reports.map((r) => r.reviews?.length)).toEqual([undefined, 1]);
});
it('keeps decisions and source ids on mobile and exposes missing dates', () => {
  const saved = identify(finish(changeTask(start, { mode: 'Incidencia', note: 'Falta grúa' })))
    .projects[0]!;
  const id = saved.reports[0]!.reportId!;
  const reviewed = advance(saved, id, 'Revisar', {
    author: 'Luis',
    authorId: 'luis-001',
    reason: 'Inspeccionar',
    owner: 'Ana',
    priority: 'Alta',
    due: '2027-01-01',
  });
  const photo = {
    ...saved.reports[0]!,
    reportId: 'proof-01',
    mode: 'Evidencia' as const,
    files: [{ uri: 'file:1', name: 'foto.jpg', image: true }],
  };
  const decision = {
    author: 'Ana',
    authorId: 'ana-001',
    role: 'field' as const,
    reason: 'Recibido',
    evidenceId: photo.reportId,
  };
  expect(advance(reviewed, id, 'Atender', decision)).toBe(reviewed);
  const linked = advance(
    { ...reviewed, reports: [...reviewed.reports, photo] },
    id,
    'Atender',
    decision,
  );
  const snapshot = period(linked, '2000-01-01', '2099-12-31');
  const lines = snapshot.digests![0]!.lines;
  const draft = { lines, request: '2026-12-23T12:00:00Z', summary: 'Revisar grúa' };
  const complete = period(linked, '2000-01-01', '2099-12-31', draft);
  expect(complete.digests![0]!.summary).toBe('Revisar grúa');
  expect(period(complete, '2000-01-01', '2099-12-31', draft)).toBe(complete);
  expect(period(linked, '2000-01-01', '2099-12-31', { ...draft, lines: [] })).toBe(linked);
  const raw = publishable(snapshot, String);
  const again = receive(undefined, { version: 2, project: raw }, String, String);
  expect(again.reports[0]!.issue?.events[0]!.owner).toBe('Ana');
  expect(again.reports[0]!.issue?.events[1]?.evidenceId).toBe(photo.reportId);
  expect(answer(again, 'Incidencia en Acero')).toContain('En verificación · Ana · Recibido');
  expect(sourceReports(again, 'Incidencia en Acero')[0]?.reportId).toBe(id);
  expect(again.digests![0]!.lines[0]!.source).toBe(id);
  const source = again.digests![0]!.id;
  const reviewer = {
    author: 'Luis',
    authorId: 'luis-001',
    role: 'reviewer' as const,
    reason: 'Aclarar entrega',
  };
  const returned = reviewPeriod(again, source, 'Devuelto', reviewer);
  expect(correctPeriod(returned, source, decision)).toBe(returned);
  const corrected = correctPeriod(returned, source, { ...reviewer, reason: 'Entrega completada' });
  const copy = receive(
    undefined,
    { version: 3, project: publishable(corrected, String) },
    String,
    String,
  );
  expect(copy.digests![0]?.correction?.source).toBe(source);
  expect(copy.digests![1]?.decision?.reason).toBe('Aclarar entrega');
  expect(impact(again.tasks, again.tasks[0]!, 'Impacto')).toContain('No puedo calcular');
});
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

it('interprets a two-day delay in a Dosp question', () => {
  const t = { ...start.projects[0]!.tasks[0]!, due: '2026-12-22' };
  expect(impact([t], t, 'Si Acero se retrasa dos días')).toContain('se retrasa 2 d');
  expect(t.due).toBe('2026-12-22');
});
