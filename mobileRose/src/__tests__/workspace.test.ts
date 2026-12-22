import { includeTeam } from '@/shared/workspace/coordination';
import { consultation, propose } from '@/shared/workspace/agent';
import {
  conversationLog,
  createProject,
  attach,
  finish,
  changeTask,
  decode,
  initial,
  answer,
} from '@/shared/workspace/model';

it('answers progress for the named activity even after an incident or selection change', () => {
  const p = createProject(initial, 'Torre', 'Colado').projects[0]!;
  const row = { ...p.tasks[0]!, date: '2026-12-20', quantity: '45', unit: 'm²' };
  p.tasks.push({ ...p.tasks[0]!, title: 'Acero' });
  p.selected = 1;
  p.reports = [
    { ...row, date: '2026-12-21', mode: 'Incidencia', quantity: '1', unit: 'incidencia' },
    row,
  ];
  expect(answer(p, 'Último avance de Colado')).toContain('45 m²');
  expect(answer(p, 'Avance de la obra')).toContain('45 m²');
});

it('isolates drafts and rejects an empty, invalid or duplicate report', () => {
  const one = createProject(initial, ' Obra 1 ', 'Colado');
  const edit = changeTask(one, { note: 'Turno tarde', quantity: '3,5', unit: 'm³' });
  expect(finish(one)).toBe(one);
  const invalid = changeTask(edit, { quantity: '-1' });
  expect(finish(invalid)).toBe(invalid);
  const other = createProject(edit, 'Obra 2', 'Acero');
  expect(other.projects[1]!.tasks[0]!.note).toBe('');
  const saved = finish({ ...other, active: 0 });
  expect(saved.projects[0]!.reports[0]!.quantity).toBe('3,5');
  expect(finish(saved)).toBe(saved);
  expect(decode(JSON.stringify(saved))).toEqual(saved);
  expect(() => decode('{"projects":[{}]}')).toThrow();
  expect(answer(saved.projects[0]!, 'resumen')).toContain('Colado');
  expect(answer(saved.projects[1]!, 'resumen')).not.toContain('Colado');
});

it('uses the task report evidence count', () => {
  const item = createProject(initial, 'Norte', 'Pilotes');
  const saved = finish(
    changeTask(item, {
      quantity: '1',
      unit: 'm',
      note: 'Inicio',
      files: [{ uri: 'file:///a.png', image: true, name: 'a.png' }],
    }),
  );
  expect(answer(saved.projects[0]!, 'evidencias')).toContain('1 archivo en reportes');
});

it('records issues and evidence without requesting construction quantities', () => {
  const site = createProject(initial, 'A', 'Acero');
  const issue = changeTask(site, { mode: 'Incidencia', note: 'Sin acceso', stopsWork: true });
  const blocked = finish(issue);
  expect(blocked.projects[0]!.tasks[0]!.blocked).toBe(true);
  expect(answer(blocked.projects[0]!, 'Bloqueos')).toContain('Acero: Sin acceso');
  const media = changeTask(blocked, { mode: 'Evidencia' });
  expect(finish(media)).toBe(media);
  const saved = finish(
    changeTask(media, { files: [{ uri: 'file:///a', name: 'Muro', image: true }] }),
  );
  expect(saved.projects[0]!.reports[0]!.note).toBe('Muro');
  expect(saved.projects[0]!.reports[1]!.unit).toBe('incidencia');
});

it('preserves each capture through reload, submission and late picker responses', () => {
  const site = createProject(initial, 'Norte', 'Losa');
  const image = { name: 'placa', uri: 'file:///p', image: true };
  const progress = changeTask(site, {
    note: 'Avance parcial',
    quantity: '15',
    unit: 'kg',
    files: [image],
  });
  const issue = changeTask(progress, { mode: 'Incidencia' });
  expect(issue.projects[0]!.tasks[0]).toMatchObject({
    note: '',
    files: [],
    quantity: '',
    unit: '',
  });
  expect(attach(progress, image, 'task')(issue)).toBe(issue);
  const media = changeTask(changeTask(issue, { note: 'Sin luz' }), {
    mode: 'Evidencia',
    note: 'Plano',
  });
  const restored = decode(JSON.stringify(media));
  const saved = finish(changeTask(restored, { mode: 'Incidencia' }));
  expect(saved.projects[0]!.reports[0]).toMatchObject({ note: 'Sin luz', files: [] });
  expect(saved.projects[0]!.reports[0]).not.toHaveProperty('drafts');
  expect(changeTask(saved, { mode: 'Avance' }).projects[0]!.tasks[0]).toMatchObject({
    note: 'Avance parcial',
    quantity: '15',
    files: [image],
  });
  expect(changeTask(saved, { mode: 'Incidencia' }).projects[0]!.tasks[0]!.note).toBe('');
  expect(changeTask(saved, { mode: 'Evidencia' }).projects[0]!.tasks[0]!.note).toBe('Plano');
});

it('preserves progress measurements on legacy non-progress drafts', () => {
  const old = createProject(initial, 'Norte', 'Cimientos');
  Object.assign(old.projects[0]!.tasks[0]!, {
    mode: 'Incidencia',
    quantity: '6',
    unit: 'm',
    note: 'Lluvia',
  });
  const site = decode(JSON.stringify(old));
  expect(changeTask(site, { mode: 'Avance' }).projects[0]!.tasks[0]).toMatchObject({
    quantity: '6',
    unit: 'm',
    note: '',
  });
  expect(finish(site).projects[0]!.reports[0]!.note).toBe('Lluvia');
});
it('never stops work for an incident unless explicitly selected', () => {
  const state = createProject(initial, 'Torre', 'Muro');
  const first = finish(changeTask(state, { mode: 'Incidencia', note: 'Polvo' }));
  const second = finish(changeTask(first, { note: 'Pintura' }));
  expect(second.projects[0]?.tasks[0]?.blocked).toBe(false);
  expect(second.projects[0]?.reports.map((r) => r.issue?.blocks)).toEqual([false, false]);
});

it('keeps the named activity, measurement and source together across turns', () => {
  const state = createProject(initial, 'Sur', 'Colado');
  const p = state.projects[0]!;
  const steel = { ...p.tasks[0]!, title: 'Acero', activityId: 'steel' };
  p.tasks.push(steel);
  p.reports = [
    { ...steel, reportId: 'old', date: '2026-12-18', quantity: '5', unit: 'kg' },
    { ...p.tasks[0]!, reportId: 'concrete', date: '2026-12-20', quantity: '45', unit: 'm²' },
    { ...steel, reportId: 'steel12', date: '2026-12-19', quantity: '12', unit: 'kg' },
  ];
  const next = propose(state, 'consulta', '¿Cómo vamos con Acero?');
  const site = next.projects[0]!;
  expect(site.selected).toBe(1);
  expect(site.history?.[0]).toMatchObject({
    task: 1,
    sourceId: 'steel12',
    body: expect.stringContaining('12 kg'),
  });
  site.reports.unshift({
    ...steel,
    reportId: 'new',
    date: '2026-12-21',
    quantity: '18',
    unit: 'kg',
  });
  const reply = propose(next, 'consulta', '¿De dónde sale?').projects[0]!.history?.at(-1);
  expect(reply?.sourceId).toBe('steel12');
  expect(reply?.body).toContain('12 kg');
});

it('separates review states, units and successive percentage readings', () => {
  const p = createProject(initial, 'Torre', 'Colado').projects[0]!;
  const row = { ...p.tasks[0]!, date: '2026-12-19' };
  p.reports = [
    {
      ...row,
      reportId: 'a',
      quantity: '32',
      unit: 'kg',
      reviews: [{ status: 'Aprobado', date: '2026-12-21', note: '' }],
    },
    { ...row, reportId: 'b', quantity: '12', unit: 'kg' },
    { ...row, reportId: 'c', quantity: '40', unit: '%' },
    { ...row, reportId: 'd', quantity: '45', date: '2026-12-22', unit: '%' },
    { ...row, reportId: 'e', quantity: '0,5', unit: 'kg' },
  ];
  const body = answer(p, '¿Cómo vamos?');
  expect(body).toContain('Aprobado · 32 kg');
  expect(body).toContain('Pendiente · 12.5 kg');
  expect(body).toContain('Última lectura · 45 %');
  expect(body).not.toContain('40 %');
});

it('keeps a private source for the assigned front without changing the project', () => {
  const p = createProject(initial, 'Torre', 'Colado').projects[0]!;
  p.tasks[0]!.owner = 'Ana';
  p.reports = [{ ...p.tasks[0]!, reportId: 'a', date: '2026-12-20', quantity: '45', unit: 'm²' }];
  const own = consultation(p, '¿Y cómo va mi frente?', 'Ana');
  expect(own.body).toContain('Actividades de Ana');
  expect(consultation({ ...p, history: [own] }, '¿En qué te basas?', 'Ana').sourceIds).toEqual([
    'a',
  ]);
  expect(consultation(p, '¿Cómo va mi frente?', 'Luis').sourceId).toBeUndefined();
  const first = consultation(p, 'Solo mi frente', 'Ana');
  expect(first.body).toContain('45 m²');
  expect(consultation({ ...p, history: [first] }, '¿De dónde sale?', 'Ana').sourceId).toBe('a');
  expect(consultation(p, 'Solo mi frente', 'Luis').sourceId).toBeUndefined();
  expect(p.history ?? []).toHaveLength(0);
});

it('orders conversations without moving profile indexes or treating imported members as replies', () => {
  const p = createProject(initial, 'Torre', 'Losa').projects[0]!;
  const older = consultation(p, 'Resumen');
  const recent = { ...older, prompt: 'Avance', created: '2030-01-01T12:00:00Z' };
  p.history = includeTeam(
    [recent, { ...older, created: '2026-01-01T12:00:00Z' }],
    [{ role: 'field', name: 'Ana' }],
  );
  expect(conversationLog(p).map((r) => r.index)).toEqual([1, 0]);
  expect(p.history[2]?.body).toBe('Ana');
});
