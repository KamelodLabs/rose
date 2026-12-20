import { expect, it } from 'vitest';
import { calculate, importRows, reviseDates, resolveBlock } from '@/features/continuity';
import type { Activity, SharedProject } from '@/shared/continuity/project';

const tasks: Activity[] = [
  { id: 'task-001', title: 'Acero', due: '2026-12-19', duration: 3, blocked: false },
  {
    id: 'task-002',
    title: 'Colado',
    due: '2026-12-20',
    after: ['task-001'],
    duration: 2,
    blocked: true,
  },
  { id: 'task-003', title: 'Pintura', due: '2026-12-19', blocked: false },
];
it('propagates completion dates along dependencies, not independent activities', () => {
  const revised = reviseDates(tasks, { ...tasks[0]!, due: '2026-12-22' });
  expect(revised.map((a) => a.due)).toEqual(['2026-12-22', '2026-12-24', '2026-12-19']);
  expect(calculate(revised).critical).toEqual(new Set(['task-001', 'task-002']));
  expect(() => reviseDates(tasks, { ...tasks[0]!, after: ['task-002'] })).toThrow(/ciclo/);
});
it('previews imports without replacing existing activities', () => {
  const imported = importRows(
    [
      ['Tarea', 'Fecha'],
      ['Cimbra', '2026-12-22'],
    ],
    tasks,
  );
  expect(imported[0]).toMatchObject({ title: 'Cimbra', due: '2026-12-22' });
  expect(() =>
    importRows(
      [
        ['Tarea', 'Fecha'],
        ['Acero', '2026-12-22'],
      ],
      tasks,
    ),
  ).toThrow();
  expect(tasks).toHaveLength(3);
});
it('requires traceability to resolve a blocker', () => {
  const p: SharedProject = { id: 'obra-001', name: 'Torre', tasks, reports: [], documents: [] };
  expect(resolveBlock(p, tasks[1]!, '')).toBe(p);
  const next = resolveBlock(p, tasks[1]!, 'Aprobación técnica');
  expect(next.tasks[1]?.blocked).toBe(false);
  expect(next.reports[0]).toMatchObject({
    taskId: 'task-002',
    unit: 'resolución',
    note: 'Aprobación técnica',
  });
});
