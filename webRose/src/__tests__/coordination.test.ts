import { it, expect } from 'vitest';
import {
  available,
  reply,
  decide,
  validChange,
  type SharedProject,
} from '@/shared/continuity/project';
const project: SharedProject = {
  id: 'site-01',
  name: 'Torre',
  tasks: [{ id: 'task-01', title: 'Losa', blocked: false, due: '' }],
  documents: [],
  reports: [
    {
      id: 'record-01',
      title: 'Losa',
      taskId: 'task-01',
      quantity: '4',
      unit: 'm2',
      blocked: false,
      date: new Date().toISOString(),
      note: '',
      files: [],
      reviews: [{ status: 'Aprobado', date: new Date().toISOString(), note: 'ok' }],
    },
  ],
  rates: [{ taskId: 'task-01', quantity: 8, unit: 'm²', price: 50 }],
  claims: [
    {
      id: 'claim-01',
      taskId: 'task-01',
      quantity: 3,
      price: 50,
      unit: 'm²',
      date: '2026-12-20',
      status: 'En revisión',
    },
  ],
};
it('reserves submitted quantities and requires a traceable return before reusing them', () => {
  expect(available(project, project.rates![0]!)).toBe(1);
  expect(decide(project, 'claim-01', 'Devuelta', { note: '', author: 'Ana' })).toBe(project);
  const next = decide(project, 'claim-01', 'Devuelta', { note: 'Medir', author: 'Ana' });
  expect(available(next, next.rates![0]!)).toBe(4);
  expect(decide(next, 'claim-01', 'Aprobada', { note: 'ok', author: 'Ana' })).toBe(next);
  expect(validChange({ base: 0, operation: 'action-01', project: next })).toBe(true);
  expect(
    validChange({
      base: 0,
      operation: 'action-01',
      project: { ...next, rates: [{ ...project.rates![0]!, price: -1 }] },
    }),
  ).toBe(false);
});
it('refuses approval when measured backing is lost or over-reserved', () => {
  const stale = { ...project, reports: [] };
  expect(decide(stale, 'claim-01', 'Aprobada', { author: 'Ana', note: '' })).toBe(stale);
  const over = {
    ...project,
    claims: [...project.claims!, { ...project.claims![0]!, id: 'claim-02' }],
  };
  expect(decide(over, 'claim-01', 'Aprobada', { author: 'Ana', note: '' })).toBe(over);
  expect(
    decide(project, 'claim-01', 'Aprobada', { author: 'Ana', note: '' }).claims![0]!.status,
  ).toBe('Aprobada');
});
it('enforces inspection and change transitions', () => {
  const p: SharedProject = {
    ...project,
    threads: [
      {
        id: 'thread-01',
        taskId: 'task-01',
        kind: 'Inspección',
        owner: 'Luis',
        due: '2026-12-25',
        events: [{ action: 'Abrir', author: 'Luis', note: 'Nivel', date: '2026-12-20' }],
      },
    ],
  };
  const message = { author: 'Ana', note: 'Verificar' };
  expect(reply(p, 'thread-01', 'Aceptar cambio', message)).toBe(p);
  const failed = reply(p, 'thread-01', 'No conforme', message);
  expect(reply(failed, 'thread-01', 'Conforme', message)).toBe(failed);
  const retried = reply(failed, 'thread-01', 'Reinspeccionar', message);
  expect(reply(retried, 'thread-01', 'Conforme', message).threads![0]!.events).toHaveLength(4);
});
it('records decisions and reopening without losing the question', () => {
  const thread = {
    id: 'thread-01',
    taskId: 'task-01',
    kind: 'Consulta',
    owner: 'Luis',
    events: [{ action: 'Abrir', author: 'Luis', note: '¿Espesor?', date: '2026-12-20' }],
  } as const;
  const p: SharedProject = { ...project, threads: [{ ...thread, events: [...thread.events] }] };
  const closed = reply(p, thread.id, 'Resolver', { note: '15 cm', author: 'Ana' });
  const reopened = reply(closed, thread.id, 'Reabrir', { note: 'Revisar plano', author: 'Luis' });
  expect(reopened.threads![0]!.events.map((e) => e.action)).toEqual([
    'Abrir',
    'Resolver',
    'Reabrir',
  ]);
});
