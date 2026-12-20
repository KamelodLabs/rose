import { expect, it } from 'vitest';
import { respond, confirmDate } from '@/features/continuity';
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
