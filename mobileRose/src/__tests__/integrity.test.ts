import { reminder } from '@/shared/workspace/calendar';
import { dateProposal, initial, createProject, changeTask, finish } from '@/shared/workspace/model';
import {
  changeMemory,
  intent,
  propose,
  transition,
  entries,
  personalNotes,
} from '@/shared/workspace/agent';
import { reviewReport } from '@/shared/workspace/operations';
import { parseSchedule, handoff, transferParts } from '@/shared/workspace/handoff';
const base = createProject(initial, 'Sur', 'Colado');
it('exports only business data and previews valid schedules', () => {
  const visit = transition(propose(base, 'visita', 'Turno noche'), 0, 'confirmed');
  expect(JSON.parse(handoff(visit.projects[0]!)).visits[0].note).toBe('Turno noche');
  expect(parseSchedule('Tarea,Fecha\nRevisión,2027-03-01', base.projects[0]!)).toHaveLength(1);
  expect(() => parseSchedule('Tarea,Fecha\nColado,2027-03-01', base.projects[0]!)).toThrow();
  expect(() => parseSchedule('Tarea,Fecha\nAcero,2027-02-29', base.projects[0]!)).toThrow();
});
it('checks the complete batch, including blank rows and ambiguous dates', () => {
  const project = base.projects[0]!;
  const parse = (rows: string) => parseSchedule('Tarea;Fecha\n' + rows, project);
  expect(parse('A;2028-02-29')).toEqual([{ title: 'A', due: '2028-02-29' }]);
  expect(() => parse('A;2028-02-29\n\nB;2028-03-01')).toThrow('Fila 3');
  expect(() => parse('A;03/04/2027')).toThrow('AAAA-MM-DD');
  expect(() => parse('A;2028-02-29\na;2028-03-01')).toThrow('ya existe');
  expect(() => parse('A;2028-02-29;Ana')).toThrow('solo Tarea');
  expect(() => parse(Array.from({ length: 101 }, (_, i) => i + ';2027-01-01').join('\n'))).toThrow(
    '100 actividades',
  );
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

it('parses dates and times without altering history', () => {
  expect(reminder('mañana a las 9', '2026-12-31')).toMatchObject({
    date: '2027-01-01',
    time: '09:00',
  });
  expect(reminder('cada viernes 14:30', '2026-12-31')).toEqual({
    date: '2027-01-01',
    time: '14:30',
    interval: 7,
  });
  expect(reminder('13/02/2027 a las 4 pm', '2026-12-31')).toMatchObject({
    date: '2027-02-13',
    time: '16:00',
  });
  const memo = transition(propose(base, 'memoria', 'Entregar en acceso norte'), 0, 'confirmed');
  const response = propose(memo, 'consulta', 'Resumen');
  expect(entries(response.projects[0]!)[1]?.body).not.toContain('acceso norte');
  expect(personalNotes(response.projects[0]!, 0, false)).toContain('acceso norte');
  expect(personalNotes(response.projects[0]!, 0, true)).toBe('');
  expect(personalNotes(response.projects[0]!, 1, false)).toBe('');
});

it('previews a chain, preserves float and refuses to reschedule completed work', () => {
  const task = base.projects[0]!.tasks[0]!;
  const a = { ...task, due: '2026-12-21', activityId: 'a' };
  const b = {
    ...task,
    due: '2026-12-22',
    activityId: 'b',
    after: ['a'],
    plan: { calendar: 5 as const },
  };
  const c = { ...task, due: '2026-12-31', activityId: 'c', after: ['b'] };
  const next = dateProposal([c, b, a], a, '2026-12-25');
  expect(next.rows?.map((t) => t.due)).toEqual(['2026-12-31', '2026-12-28', '2026-12-25']);
  expect(next.changes).toHaveLength(2);
  expect(b.due).toBe('2026-12-22');
  expect(dateProposal([a, { ...b, done: true }], a, '2026-12-25').error).toMatch(/terminada/);
  expect(dateProposal([a, b], a, '').error).toMatch(/sucesoras/);
  expect(dateProposal([a, b], b, '2026-12-20').error).toMatch(/laborable/);
});

it('edits only the selected private memory and clears the original prompt on deletion', () => {
  const text = 'Dosp, guarda en tu memoria: Entrada norte';
  expect(intent(text)).toBe('memoria');
  const memo = transition(propose(base, 'memoria', text), 0, 'confirmed');
  const note = entries(memo.projects[0]!)[0]!;
  expect(note.body).toBe('Entrada norte');
  const guest = { ...memo, actor: 0 };
  expect(changeMemory(guest, note, null)).toBe(guest);
  const updated = changeMemory(memo, note, 'Puerta sur');
  expect(personalNotes(updated.projects[0]!, 0, false)).toBe('Puerta sur');
  expect(changeMemory(updated, note, null)).toBe(updated);
  const cleared = changeMemory(updated, entries(updated.projects[0]!)[0]!, null);
  expect(JSON.stringify(cleared)).not.toMatch(/Entrada norte|Puerta sur/);
});

it('splits a large journal into complete importable records without dropping the boundary row', () => {
  const project = finish(changeTask(base, { quantity: '2', unit: 'm', note: 'Ejes' })).projects[0]!;
  const reports = Array.from({ length: 205 }, (_, i) => ({
    ...project.reports[0]!,
    note: 'Parte ' + i + 'x'.repeat(1200),
  }));
  const parts = transferParts({ ...project, reports });
  expect(parts).toHaveLength(3);
  expect(parts.at(-1)?.end).toBe(206);
  expect(parts.every((p) => p.message.length <= 120000)).toBe(true);
  expect(parts[1]?.start).toBe(parts[0]!.end + 1);
  const rows = parts.flatMap((p) => JSON.parse(p.message).reports);
  expect(rows.map((r) => r.note)).toEqual(reports.map((r) => r.note));
  expect(parts.every((p) => JSON.parse(p.message).project === project.name)).toBe(true);
});
