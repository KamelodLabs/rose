import { annotate } from '@/shared/workspace/marks';
import { fieldRows, valued } from '@/shared/workspace/ledger';
import {
  changeTask,
  finish,
  decode,
  initial,
  createProject,
  answer,
} from '@/shared/workspace/model';
import { identify, publishable, receive } from '@/shared/workspace/continuity';
import {
  validInvitation,
  enterInvitation,
  enterPersonal,
  endSession,
  refreshProfile,
  personalProfile,
  respondToItem,
  selectProfile,
  restoreProfile,
} from '@/shared/workspace/coordination';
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

it('separates unpriced field units and values the most recent percentage only', () => {
  const p = identify(createProject(initial, 'Torre', 'Colado')).projects[0]!;
  const task = p.tasks[0]!;
  const reading = (date: string, quantity: string) => ({
    ...task,
    unit: '%',
    date,
    quantity,
    reviews: [{ date, note: 'OK', status: 'Aprobado' as const }],
  });
  const site = {
    ...p,
    reports: [
      reading('2026-12-20', '45'),
      reading('2026-12-19', '30'),
      { ...reading('2026-12-21', '12'), unit: 'kg', reviews: [] },
    ],
  };
  expect(answer(site, '¿Cuánto puedo estimar de Colado?')).toContain(
    'Campo aprobado 45 %\nSin precio',
  );
  expect(fieldRows(site)[0]).toMatchObject({ approved: '45 %', pending: '12 kg', unit: '' });
  expect(
    valued(site, { taskId: task.activityId!, unit: '%', quantity: 100, price: 50 }).earned,
  ).toBe(45);
});

it('preserves the original and normalized photo marks in a round trip', () => {
  const site = identify(createProject(initial, 'Torre', 'Acero'));
  const project = site.projects[0]!;
  const file = { name: 'foto.jpg', image: true, uri: 'file:source' };
  const report = {
    ...project.tasks[0]!,
    date: new Date().toISOString(),
    reportId: 'photo-123',
    files: [file],
  };
  project.reports = [report];
  const marked = annotate(site, report, file, [
    [1500, 3500],
    [2400, 4100],
  ]);
  const payload = publishable(marked.projects[0]!, () => 'YQ==');
  const copy = receive(undefined, { project: payload, version: 2 }, () => 'file:copy', String);
  expect(copy.reports[0]!.files[0]!.marks?.[0]?.points).toEqual([
    [1500, 3500],
    [2400, 4100],
  ]);
  expect(payload.reports[0]!.files[0]!.data).toBe('YQ==');
  expect(annotate(marked, report, file, null)).toBe(marked);
  const current = marked.projects[0]!.reports[0]!;
  expect(
    annotate(marked, current, current.files[0]!, null).projects[0]!.reports[0]!.files[0]!.marks,
  ).toEqual([]);
});

it('keeps unsubmitted field details and photos private across local profiles and restarts', () => {
  const p = identify(createProject(initial, 'Sur', 'Cimbra')).projects[0]!;
  const project = receive(
    undefined,
    {
      project: {
        ...publishable(p, String),
        members: [{ name: 'Ana', role: 'field', id: 'ana-123' }],
      },
      version: 1,
    },
    String,
    String,
  );
  const personal = changeTask(
    { ...initial, projects: [project] },
    {
      note: 'nota personal',
      shiftLog: { location: 'Eje 22' },
      files: [{ name: 'privada.jpg', uri: 'file:///private.jpg', image: true }],
    },
  );
  const ana = selectProfile(personal, 0, 'field');
  expect(ana.projects[0]!.tasks[0]).toMatchObject({ note: '', files: [] });
  const pending = changeTask(ana, { note: 'nota Ana', quantity: '9', unit: 'm' });
  const replaced = refreshProfile(pending, {
    ...pending,
    projects: [
      { ...pending.projects[0]!, members: [{ name: 'Ana', id: 'ana-other', role: 'field' }] },
    ],
  });
  expect(replaced.role).toBe('reader');
  expect(replaced.projects[0]!.tasks[0]!.note).toBe('');
  expect(personalProfile(replaced).projects[0]!.tasks[0]!.note).toBe('nota personal');
  const home = personalProfile(decode(JSON.stringify(pending)));
  expect(home.projects[0]!.tasks[0]).toMatchObject({
    note: 'nota personal',
    shiftLog: { location: 'Eje 22' },
    files: [{ name: 'privada.jpg' }],
  });
  expect(JSON.stringify(publishable(home.projects[0]!, String))).not.toMatch(
    /privada|nota personal|nota Ana|Eje 22/,
  );
  const sent = finish(selectProfile(home, 0, 'field')).projects[0]!.reports[0];
  expect(sent?.note).toBe('nota Ana');
  expect(JSON.stringify(sent)).not.toMatch(/privada|nota personal|Eje 22/);
});

it('restores the personal site after closing a local guest session in another project', () => {
  const home = identify(createProject(initial, 'Casa', 'Patio'));
  const site = identify(createProject(initial, 'Torre', 'Colado')).projects[0]!;
  const joined = receive(
    undefined,
    {
      version: 1,
      project: {
        ...publishable(site, String),
        members: [{ id: 'ana-123', name: 'Ana', role: 'field' }],
      },
    },
    String,
    String,
  );
  const closed = endSession({ ...home, projects: [...home.projects, joined] });
  expect(enterInvitation(closed, 1, 'missing')).toBe(closed);
  const guest = enterInvitation(decode(JSON.stringify(closed)), 1, 'ana-123');
  expect(guest).toMatchObject({ active: 1, role: 'field', access: 'guest' });
  expect(validInvitation(decode(JSON.stringify(guest)))).toBe(true);
  const revoked = refreshProfile(guest, {
    ...guest,
    projects: [
      home.projects[0]!,
      {
        ...guest.projects[1]!,
        members: guest.projects[1]!.members!.map((m) => ({ ...m, suspended: true })),
      },
    ],
  });
  expect(revoked.access).toBe('closed');
  expect(enterInvitation(revoked, 1, 'ana-123')).toBe(revoked);
  const removed = {
    ...guest,
    projects: [home.projects[0]!, { ...guest.projects[1]!, members: [] }],
  };
  expect(validInvitation(removed)).toBe(false);
  const denied = refreshProfile(guest, removed);
  expect(denied.access).toBe('closed');
  expect(enterInvitation(denied, 1, 'ana-123')).toBe(denied);
  expect(publishable(denied.projects[1]!, String).members).toBeUndefined();
  const restored = enterPersonal(endSession(guest));
  expect(restored.active).toBe(0);
  expect(restored.actor).toBeUndefined();
});
