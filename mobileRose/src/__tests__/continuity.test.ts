import { mentions, addressed } from '@/shared/workspace/mentions';
import {
  answer,
  createProject,
  addTask,
  initial,
  changeTask,
  finish,
  decode,
  resolveBlock,
} from '@/shared/workspace/model';
import {
  identify,
  knownVersions,
  publishable,
  receive,
  reconcile,
  refreshInactive,
  stageUpload,
} from '@/shared/workspace/continuity';
import { propose, transition } from '@/shared/workspace/agent';

import { respondToItem, selectProfile } from '@/shared/workspace/coordination';
it('retains a locally selected reviewer role on the wire', () => {
  const s = identify(createProject(initial, 'Torre', 'Colado'));
  const joined = transition(transition(propose(s, 'equipo', 'Ana'), 0, 'confirmed'), 0, 'done');
  const active = selectProfile(joined, 0, 'reviewer');
  expect(publishable(active.projects[0]!, String).members?.[0]?.role).toBe('reviewer');
});
it('synchronizes reviewer decisions and protects reader access', () => {
  const s = identify(createProject(initial, 'Torre', 'Acero'));
  const raw = publishable(s.projects[0]!, String);
  const p = receive(
    undefined,
    {
      version: 1,
      project: {
        ...raw,
        members: [{ name: 'Ana', role: 'reviewer' }],
        claims: [
          {
            id: 'claim-001',
            taskId: raw.tasks[0]!.id,
            quantity: 3,
            price: 60,
            unit: 'm²',
            status: 'En revisión',
            date: '2026-12-21',
          },
        ],
      },
    },
    String,
    String,
  );
  const reader = { ...s, projects: [p], actor: 0, role: 'reader' as const };
  expect(respondToItem(reader, 'claim-001', 'Devuelta', 'Revisar')).toBe(reader);
  expect(
    respondToItem(sWithRole(), 'claim-001', 'Aprobada', 'Conforme').projects[0]!.claims![0]!.status,
  ).toBe('En revisión');
  function sWithRole() {
    return { ...reader, role: 'reviewer' as const };
  }
  const result = respondToItem({ ...reader, role: 'reviewer' }, 'claim-001', 'Devuelta', 'Revisar');
  expect(
    publishable(decode(JSON.stringify(result)).projects[0]!, String).claims?.[0]?.decision?.author,
  ).toBe('Ana');
});

it('rejects infeasible dates in both the activity and Dosp', () => {
  const p = identify(addTask(createProject(initial, 'Torre', 'Acero'), 'Colado', '2026-12-23'));
  const [a, b] = p.projects[0]!.tasks;
  a!.due = '2026-12-21';
  b!.after = [a!.activityId!];
  b!.duration = 2;
  expect(changeTask(p, { due: '2026-12-22' })).toBe(p);
  const proposed = propose(p, 'fecha', 'Reprogramar 2026-12-22');
  expect(transition(proposed, 0, 'confirmed')).toBe(proposed);
});

it('retains plan metadata and separates incidents from blockers with a resolution record', () => {
  const site = identify(createProject(initial, 'Torre Norte', 'Colado'));
  const note = finish(
    changeTask(site, {
      mode: 'Incidencia',
      note: 'Detalle menor',
      stopsWork: false,
      duration: 4,
      baseline: '2026-12-20',
    }),
  );
  expect(note.projects[0]!.tasks[0]!.blocked).toBe(false);
  const held = finish(
    changeTask(note, { mode: 'Incidencia', note: 'Acceso cerrado', stopsWork: true }),
  );
  const next = identify(resolveBlock(held, 'Acceso liberado'));
  const shared = publishable(next.projects[0]!, () => '');
  expect(shared.tasks[0]).toMatchObject({ duration: 4, baseline: '2026-12-20', blocked: false });
  expect(shared.reports[0]!.unit).toBe('resolución');
});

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
it('keeps filing metadata and local file identity when versions move', () => {
  const p = identify(createProject(initial, 'Obra', 'Colado')).projects[0]!;
  const jpg = {
    image: true,
    name: 'losa.jpg',
    uri: 'file:///img.jpg',
    filing: [{ date: '2026-12-10', title: 'Sur', tags: 'muro', folder: '', note: 'Junta' }],
  };
  const before = { ...p, documents: [jpg] };
  const remote = publishable(before, () => 'YQ==');
  expect(remote.documents[0]?.filing).toEqual(jpg.filing);
  const incoming = {
    ...remote,
    documents: [{ ...remote.documents[0]!, version: 2, data: 'Yg==' }, ...remote.documents],
  };
  const write = jest.fn(() => 'file:///new.jpg');
  const result = receive(before, { version: 3, project: incoming }, write, () => 'YQ==');
  expect(write).toHaveBeenCalledTimes(1);
  expect(result.documents[1]?.uri).toEqual(jpg.uri);
});

it('keeps shift details private per mode until a report is saved', () => {
  const base = identify(createProject(initial, 'Puente', 'Apoyo'));
  const shiftLog = { location: 'Eje A-17', people: '8', shift: 'Tarde' };
  const draft = changeTask(base, { note: 'Armado', quantity: '7', unit: 'm²', shiftLog });
  const incident = changeTask(draft, { mode: 'Incidencia' });
  expect(incident.projects[0]!.tasks[0]!.shiftLog).toBeUndefined();
  expect(JSON.stringify(publishable(incident.projects[0]!, String))).not.toContain('Eje A-17');
  const restored = changeTask(incident, { mode: 'Avance' });
  expect(restored.projects[0]!.tasks[0]!.shiftLog).toEqual(shiftLog);
  const done = finish(restored).projects[0]!;
  expect(done.tasks[0]!.shiftLog).toBeUndefined();
  expect(answer(done, 'Último parte de jornada')).toContain('Eje A-17');
  const wire = publishable(done, String);
  expect(
    receive(undefined, { project: wire, version: 1 }, String, String).reports[0]!.shiftLog,
  ).toEqual(shiftLog);
});

it('keeps an archived site and restores it without changing task identities', () => {
  const p = identify(createProject(initial, 'Torre', 'Losa')).projects[0]!;
  const site = {
    organization: 'Taller',
    location: 'Norte',
    stage: 'Cierre',
    archived: true,
    changed: new Date().toISOString(),
  };
  const payload = publishable({ ...p, site }, String);
  const synced = receive(p, { project: payload, version: 2 }, String, String);
  expect(synced.site).toEqual(site);
  const back = receive(
    synced,
    { project: { ...payload, site: { ...site, archived: false } }, version: 3 },
    String,
    String,
  );
  expect(back.site?.archived).toBe(false);
  expect(back.tasks[0]?.activityId).toBe(p.tasks[0]?.activityId);
});

it('refreshes inactive invitations and site details without overwriting private drafts or pending changes', () => {
  const raw = publishable(identify(createProject(initial, 'Puente', 'Trazo')).projects[0]!, String);
  const old = receive(
    undefined,
    { version: 1, project: { ...raw, members: [{ name: 'Eva', role: 'reader' }] } },
    String,
    String,
  );
  old.tasks[0]!.note = 'Borrador';
  const remote = { version: 2, project: { ...raw, name: 'Puente sur', members: [] } };
  const updated = refreshInactive(old, remote, String, String);
  expect(updated.name).toBe('Puente sur');
  expect(updated.members).toEqual([]);
  expect(updated.tasks[0]!.note).toBe('Borrador');
  for (const p of [
    updated,
    { ...old, name: 'Cambio pendiente' },
    stageUpload(old),
    { ...old, privateCopy: true },
  ]) {
    expect(refreshInactive(p, remote, String, String)).toBe(p);
  }
});

it('confirms web reminder proposals once and keeps private drafts off the wire', () => {
  const s = identify(createProject(initial, 'Puente', 'Acero'));
  const raw = publishable(s.projects[0]!, String);
  const pending = {
    kind: 'aviso' as const,
    taskId: raw.tasks[0]!.id,
    body: 'Inspección',
    prompt: 'Recuérdame inspección',
    sourceIds: undefined,
    dateChanges: undefined,
    reportId: undefined,
    created: '2026-12-21T10:10:00Z',
    original: '',
    scope: 'task' as const,
    status: 'review' as const,
    alarm: { date: '2026-12-28', time: '09:00', timeZone: 'America/Tijuana', interval: 7 },
  };
  const project = receive(
    undefined,
    { version: 1, project: { ...raw, turns: [pending] } },
    String,
    String,
  );
  const draft = propose({ ...s, projects: [project] }, 'aviso', 'Privado');
  expect(publishable(draft.projects[0]!, String).turns).toHaveLength(1);
  const result = publishable(transition(draft, 0, 'confirmed').projects[0]!, String);
  expect(result.reminders).toHaveLength(1);
  expect(result.reminders[0]).toMatchObject({ ...pending.alarm, created: pending.created });
  expect(result.turns[0]?.status).toBe('confirmed');
  const again = receive(project, { version: 2, project: result }, String, String);
  expect(again.history).toHaveLength(1);
  expect(publishable(again, String).turns[0]?.prompt).toBe(pending.prompt);
});

it('routes only whole mentions and clears attention after a reply in the same thread', () => {
  const members = ['Ana', 'Ana Ruiz', 'Anabel'].map((name) => ({ name, role: 'field' as const }));
  expect(mentions('Hola @ana Ruiz, @Ana Ruiz! correo@Ana y @Anabella', members)).toEqual([
    members[1],
  ]);
  expect(mentions('@Ana Ruiz', [members[0]!, { ...members[1]!, suspended: true }])).toEqual([]);
  const event = {
    author: 'Oficina',
    note: '@Ana, revisar',
    date: '2026-12-21',
    action: 'Abrir' as const,
  };
  const thread = {
    id: 'thread-1',
    taskId: 'task-1',
    owner: 'Luis',
    kind: 'Consulta' as const,
    events: [event],
  };
  expect(addressed(thread, members, 'Ana')).toBe(event);
  expect(
    addressed(
      {
        ...thread,
        events: [event, { ...event, author: 'Ana', note: 'Listo', action: 'Comentar' }],
      },
      members,
      'Ana',
    ),
  ).toBeUndefined();
});

it('round trips a paused Dosp report draft without generating a digest', () => {
  const s = identify(createProject(initial, 'Puente', 'Apoyos'));
  const plan = propose(s, 'informe', 'Prepara el informe para el viernes').projects[0]!;
  const draft = {
    at: '2026-12-21T14:00:00Z',
    from: '2026-12-18',
    to: '2026-12-25',
    summary: 'Revisar apoyos',
  };
  const saved = publishable(
    { ...plan, history: [{ ...plan.history![0]!, reportDraft: draft, status: 'paused' }] },
    String,
  );
  const again = receive(undefined, { version: 2, project: saved }, String, String);
  expect(again.history![0]).toMatchObject({
    reportDraft: draft,
    periodReport: true,
    status: 'paused',
  });
  expect(again.digests).toBeUndefined();
});

it('keeps monitoring configuration across devices without sending private personal goals', () => {
  const s = identify(createProject(initial, 'Puente', 'Apoyos'));
  const privateGoal = propose(s, 'meta', 'Meta personal');
  const plan = propose(privateGoal, 'meta', 'Vigila actividades sin responsable en la obra')
    .projects[0]!;
  const raw = publishable(plan, String);
  expect(raw.turns).toHaveLength(1);
  const copy = receive(undefined, { version: 1, project: raw }, String, String);
  expect(copy.history?.[0]).toMatchObject({
    kind: 'meta',
    monitor: { rule: 'Sin responsable', log: [] },
    status: 'review',
  });
});

it('excludes personal notes from new answers and legacy synced conversations', () => {
  const s = identify(createProject(initial, 'Puente', 'Apoyos'));
  const memo = transition(propose(s, 'memoria', 'PortonDelta'), 0, 'confirmed');
  const site = propose(memo, 'consulta', 'Resumen').projects[0]!;
  expect(JSON.stringify(publishable(site, String))).not.toContain('PortonDelta');
  const history = site.history!.map((e) =>
    e.kind === 'consulta'
      ? { ...e, body: 'Resumen de obra\nMemoria: PortonDelta\nsegunda línea' }
      : e,
  );
  expect(publishable({ ...site, history }, String).turns[0]?.body).toBe('Resumen de obra');
});

it('resumes a program audit from the shared timeline', () => {
  const s = identify(createProject(initial, 'Puente', 'Apoyos'));
  const site = propose(s, 'consulta', 'Revisa los riesgos del programa').projects[0]!;
  const raw = publishable(site, String);
  expect(raw.turns[0]?.audit?.focus).toBe('all');
  expect(
    receive(undefined, { version: 1, project: raw }, String, String).history?.[0]?.audit,
  ).toEqual(raw.turns[0]?.audit);
});

it('asks for complete data for new, private and pending projects', () => {
  const s = identify(createProject(initial, 'Torre', 'Colado'));
  expect(knownVersions(s)).toEqual({});
  const p = receive(
    undefined,
    { version: 2, project: publishable(s.projects[0]!, String) },
    String,
    String,
  );
  expect(knownVersions({ ...s, projects: [p] })).toEqual({
    'x-duspine-known': encodeURIComponent(JSON.stringify({ [p.link!.id]: 2 })),
  });
  expect(knownVersions({ ...s, projects: [stageUpload(p), { ...p, privateCopy: true }] })).toEqual(
    {},
  );
});

it('keeps a rejected snapshot until corrected and replays uncertain uploads without changing their identity', () => {
  const site = identify(createProject(initial, 'Prado', 'Trazo'));
  const task = site.projects[0]!;
  const shared = receive(
    undefined,
    { project: publishable(task, String), version: 1 },
    String,
    String,
  );
  const staged = stageUpload({ ...shared, name: 'Prado Norte' });
  const rejected = { ...staged, outbox: { ...staged.outbox!, rejected: true } };
  const recovered = decode(JSON.stringify({ ...site, projects: [rejected] })).projects[0]!;
  expect(stageUpload(recovered)).toBe(recovered);
  const edited = { ...staged, name: 'Prado Sur' };
  expect(stageUpload(edited)).toBe(edited);
  const replacement = stageUpload({ ...recovered, name: 'Prado Sur' });
  expect(replacement.outbox!.operation).not.toBe(staged.outbox!.operation);
  expect(replacement.outbox!.snapshot.name).toBe('Prado Sur');
  expect(replacement.outbox!.snapshot.outbox).toBeUndefined();
  expect(replacement.link?.version).toBe(1);
  expect(stageUpload({ ...recovered, name: shared.name }).outbox).toBeUndefined();
});
