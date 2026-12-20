import { initial, createProject, answer } from '@/shared/workspace/model';
import { identify, publishable, receive } from '@/shared/workspace/continuity';
import { respondToItem, selectProfile, restoreProfile } from '@/shared/workspace/coordination';
it('lets an assigned field profile correct but not inspect a nonconformity and keeps its history offline', () => {
  const p = identify(createProject(initial, 'Torre', 'Colado')).projects[0]!;
  const snapshot = {
    ...publishable(p, String),
    members: [{ name: 'Ana', role: 'field' as const, id: 'member-01' }],
    threads: [
      {
        taskId: p.tasks[0]!.activityId!,
        id: 'thread-1',
        owner: 'Ana',
        kind: 'No conformidad' as const,
        events: [
          { date: '2026-12-20', action: 'Abrir' as const, note: 'Corregir losa', author: 'Luis' },
        ],
      },
    ],
  };
  const project = receive(undefined, { project: snapshot, version: 2 }, String, String);
  const s = selectProfile({ ...initial, projects: [project] }, 0, 'field');
  expect(restoreProfile({ ...s, actor: undefined, role: undefined })).toMatchObject({
    role: 'field',
    actor: 0,
  });
  const other = createProject(s, 'Sur', 'Firme');
  expect(restoreProfile(other).actor).toBeUndefined();
  expect(restoreProfile({ ...other, active: 0 }).role).toBe('field');
  const next = respondToItem(s, 'thread-1', 'Corregir', 'Ajustada');
  expect(next).not.toBe(s);
  expect(respondToItem(next, 'thread-1', 'Inspeccionar', 'Todo bien')).toBe(next);
  expect(answer(next.projects[0]!, 'decisiones pendientes')).toContain('Ajustada');
  expect(publishable(next.projects[0]!, String).threads?.[0]?.events).toHaveLength(2);
});
