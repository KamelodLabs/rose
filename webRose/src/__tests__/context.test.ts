import { validChange } from '@/shared/continuity/project';
import { expect, it } from 'vitest';
import { respond, confirmDate, undoDate } from '@/features/continuity';
import type { SharedProject } from '@/shared/continuity/project';

const project: SharedProject = {
  id: 'tower-001',
  name: 'Torre Norte',
  documents: [],
  tasks: [
    { id: 'task-001', title: 'Colado', due: '', blocked: false },
    { id: 'task-002', title: 'Acero', due: '', blocked: false },
  ],
  reports: [
    {
      id: 'report-001',
      taskId: 'task-001',
      title: 'Colado',
      date: '2026-12-19T20:00:00Z',
      quantity: '45',
      unit: 'm2',
      blocked: false,
      note: 'Losa',
      files: [],
    },
  ],
};
it('distinguishes the worksite from the current activity and links the record', () => {
  const full = respond(project, 'Resumen de la obra', 'task-002');
  expect(full.reportId).toBe('report-001');
  expect(full.body).toContain('45 m²');
  expect(project.reports[0]?.unit).toBe('m2');
  const task = respond(project, 'Resumen', 'task-002');
  expect(task.body).toContain('Acero');
  expect(task.reportId).toBeUndefined();
});
it('only applies a reviewed date to the intended activity and refuses stale proposals', () => {
  const draft = respond(project, 'Reprogramar Acero 2026-12-28', '');
  expect(project.tasks[1]?.due).toBe('');
  const updated = confirmDate(project, draft, '2026-12-30');
  expect(updated.tasks[1]?.due).toBe('2026-12-30');
  expect(updated.tasks[0]?.due).toBe('');
  expect(confirmDate(updated, draft, '2026-12-31')).toBe(updated);
});
it('uses the most recent dated source even when the replica order differs', () => {
  const newer = {
    ...project.reports[0]!,
    id: 'report-002',
    date: '2026-12-20T01:00:00Z',
    unit: 'm3',
  };
  const turn = respond({ ...project, reports: [...project.reports, newer] }, 'Último avance', '');
  expect(turn.reportId).toBe('report-002');
  expect(turn.body).toContain('45 m³');
});

it('keeps the cited measurement when asking where it came from', () => {
  const first = respond(project, '¿Cómo vamos con Colado?', 'task-002');
  expect(first.body).toContain('45 m²');
  const newer = { ...project.reports[0]!, id: 'second', date: '2026-12-20', quantity: '60' };
  const changed = { ...project, reports: [newer, ...project.reports], turns: [first] };
  const source = respond(changed, '¿De dónde sale?', 'task-001');
  expect(source.reportId).toBe('report-001');
  expect(source.body).toContain('45 m²');
  expect(respond(changed, '¿De dónde sale?', 'task-002').reportId).toBeUndefined();
  expect(
    respond({ ...changed, reports: [newer] }, '¿De dónde sale?', 'task-001').reportId,
  ).toBeUndefined();
});

it('separates review states, units and successive percentage readings', () => {
  const p = { ...project };
  const row = p.reports[0]!;
  p.reports = [
    {
      ...row,
      id: 'a',
      quantity: '32',
      unit: 'kg',
      reviews: [{ status: 'Aprobado', date: '2026-12-21', note: '' }],
    },
    { ...row, id: 'b', quantity: '12', unit: 'kg' },
    { ...row, id: 'c', quantity: '40', unit: '%' },
    { ...row, id: 'd', quantity: '45', date: '2026-12-22', unit: '%' },
    { ...row, id: 'e', quantity: '0,5', unit: 'kg' },
  ];
  const first = respond(p, '¿Cómo vamos?', '');
  const body = first.body;
  expect(body).toContain('Aprobado · 32 kg');
  expect(body).toContain('Pendiente · 12.5 kg');
  expect(body).toContain('Última lectura · 45 %');
  expect(body).not.toContain('40 %');
});

it('uses team ownership for my front and never assumes an identity', () => {
  const p = {
    ...project,
    tasks: project.tasks.map((t, i) => ({ ...t, owner: i ? 'Luis' : 'Ana' })),
  };
  const first = respond(p, '¿Y cómo va mi frente?', '', 'Ana');
  expect(first.body).toContain('Actividades de Ana');
  const cited = respond({ ...p, turns: [first] }, '¿En qué te basas?', '');
  expect(cited.body).toContain('45 m²');
  expect(cited.reportId).toBe(first.reportId);
  expect(respond(p, '¿Cómo va mi frente?', '', 'Luis').reportId).toBeUndefined();
  expect(respond(p, 'Solo mi frente', '', 'Ana').body).toContain('45 m²');
  expect(respond(p, 'Solo mi frente', 'task-001', 'Luis').reportId).toBeUndefined();
  expect(respond(p, 'Solo mi frente', '').body).toContain('Selecciona');
});

it('rejects duplicated and malformed source lists before synchronizing history', () => {
  const turn = respond(project, '¿Cómo vamos?', '');
  const valid = (sourceIds: string[]) =>
    validChange({
      operation: 'update-001',
      base: 0,
      project: { ...project, turns: [{ ...turn, sourceIds }] },
    });
  expect(valid(['report-001'])).toBe(true);
  expect(valid(['report-001', 'report-001'])).toBe(false);
  expect(valid([''])).toBe(false);
});

it('records every shifted date and refuses to undo over a later edit', () => {
  const tasks = [
    { ...project.tasks[0]!, due: '2027-01-04' },
    { ...project.tasks[1]!, due: '2027-01-05', after: ['task-001'] },
  ];
  const turn = respond({ ...project, tasks }, 'Reprogramar Colado 2027-01-06', '');
  const saved = confirmDate({ ...project, tasks, turns: [turn] }, turn, turn.body);
  const current = saved.turns![0]!;
  expect(current.dateChanges).toHaveLength(2);
  expect(saved.tasks[1]!.due).toBe('2027-01-07');
  expect(undoDate(saved, current).tasks).toEqual(tasks);
  const changed = { ...saved, tasks: [saved.tasks[0]!, { ...saved.tasks[1]!, due: '2027-01-10' }] };
  expect(undoDate(changed, current)).toBe(changed);
});
