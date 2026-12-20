import {
  createProject,
  addTask,
  initial,
  changeTask,
  finish,
  decode,
} from '@/shared/workspace/model';
import { identify, publishable, receive, reconcile } from '@/shared/workspace/continuity';
import { propose } from '@/shared/workspace/agent';

it('keeps existing work and drafts across identity migration and roundtrip', () => {
  const start = createProject(initial, 'Torre Norte', 'Colado');
  const saved = finish(
    changeTask(start, {
      quantity: '45',
      unit: 'm2',
      note: 'Turno tarde',
      files: [{ name: 'a.png', uri: 'file:a', image: true }],
    }),
  );
  const local = identify(addTask(saved, 'Acero', ''));
  const p = decode(JSON.stringify(local)).projects[0]!;
  expect(identify(local)).toBe(local);
  const project = publishable(p, () => 'YQ==');
  expect(project.reports[0]!.files[0]!.data).toBe('YQ==');
  expect(project.reports[0]!.taskId).toBe(project.tasks[0]!.id);
  project.tasks[1]!.owner = 'Ana';
  project.reports[0]!.reviews = [
    { status: 'Aprobado', note: 'Bien', date: new Date().toISOString() },
  ];
  const edited = changeTask(local, { note: 'draft' });
  const next = receive(
    edited.projects[0],
    { version: 2, project },
    () => {
      throw Error('redundant download');
    },
    () => 'YQ==',
  );
  expect(next.tasks[1]).toMatchObject({ owner: 'Ana', note: 'draft' });
  expect(next.reports[0]!.reviews![0]!.note).toBe('Bien');
  expect(next.reports[0]!.files[0]!.uri).toBe('file:a');
  expect(reconcile(next, 2)).toBe('idle');
  expect(reconcile({ ...next, name: 'New' }, 3)).toBe('conflict');
  expect(reconcile({ ...next, name: 'New' }, 2)).toBe('push');
  expect(reconcile(next, 3)).toBe('pull');
});

it('starts by name and cites the exact report in project scope across devices', () => {
  const simple = createProject(initial, 'Torre Norte', '');
  expect(simple.projects[0]!.tasks[0]!.title).toBe('General de obra');
  const saved = finish(changeTask(simple, { note: 'Losa', unit: 'm2', quantity: '45' }));
  const current = identify(addTask(saved, 'Acero', ''));
  const asked = propose(current, 'consulta', 'Resumen de la obra');
  const project = publishable(asked.projects[0]!, () => '');
  expect(project.turns[0]!.body).toContain('45 m2');
  expect(project.turns[0]!.reportId).toBe(project.reports[0]!.id);
  const other = receive(
    undefined,
    { version: 1, project },
    () => '',
    () => '',
  );
  expect(other.history![0]!.reference).toBe(project.reports[0]!.date);
});

it('links only the active project and never substitutes a different photo with the same filename', () => {
  const first = createProject(initial, 'Personal', 'Local');
  const work = createProject(first, 'Torre Norte', 'Colado');
  work.projects[1]!.documents = [{ name: 'a.png', uri: 'file:a', image: true }];
  const state = identify(work);
  expect(state.projects[0]!.link).toBeUndefined();
  const project = publishable(state.projects[1]!, () => 'Yg==');
  const next = receive(
    state.projects[1],
    { version: 2, project },
    () => 'file:b',
    () => 'YQ==',
  );
  expect(next.documents[0]!.uri).toBe('file:b');
});
