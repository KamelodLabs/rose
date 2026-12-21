import { zoneDay } from '@/shared/workspace/zones';
import {
  toggleReminder,
  upcoming,
  intent,
  agenda,
  propose,
  transition,
  entries,
  nextDate,
} from '@/shared/workspace/agent';
import { reviewReport, assignName, assign, organize } from '@/shared/workspace/operations';
import {
  answer,
  finish,
  attach,
  createProject,
  initial,
  decode,
  changeTask,
} from '@/shared/workspace/model';
const start = createProject(initial, 'Aurora', 'Losa');
const log = (s: typeof start) => entries(s.projects[s.active]!);
it('supports review, pause, edit, confirm and undo across reloads', () => {
  const proposal = propose(start, 'fecha', 'Reprograma', '2027-02-01');
  expect(proposal.projects[0]!.tasks[0]!.due).toBe('');
  const paused = transition(proposal, 0, 'paused');
  expect(transition(paused, 0, 'confirmed')).toBe(paused);
  const resumed = transition(decode(JSON.stringify(paused)), 0, 'review');
  const invalid = transition(resumed, 0, 'confirmed', '2027-02-31');
  expect(invalid).toBe(resumed);
  const saved = transition(resumed, 0, 'confirmed', '2027-02-03');
  expect(saved.projects[0]!.tasks[0]!.due).toBe('2027-02-03');
  expect(transition(saved, 0, 'undone').projects[0]!.tasks[0]!.due).toBe('');
  const newer = changeTask(saved, { due: '2027-03-01' });
  expect(transition(newer, 0, 'undone')).toBe(newer);
  expect(log(createProject(saved, 'Oeste', 'Losa'))).toEqual([]);
});
it('keeps local reminders recurring and canceled actions terminal', () => {
  expect(nextDate('2028-02-28', 1)).toBe('2028-02-29');
  const reminder = propose(start, 'aviso', 'Recordar', 'Revisar');
  const canceled = transition(reminder, 0, 'canceled');
  expect(transition(canceled, 0, 'confirmed')).toBe(canceled);
  expect(log(transition(reminder, 0, 'confirmed'))[0]?.body).toBe('Revisar');
});

it('gates assignments on local acceptance, preserves report decisions and file organization', () => {
  const invite = transition(propose(start, 'equipo', 'Equipo · Ana'), 0, 'confirmed');
  expect(assign(invite, 0)).toBe(invite);
  const accepted = assign(transition(invite, 0, 'done'), 0);
  expect(accepted.projects[0]!.tasks[0]!.owner).toBe('Equipo · Ana');
  const saved = finish(changeTask(accepted, { note: 'Concreto', unit: 'm3', quantity: '8' }));
  const date = saved.projects[0]!.reports[0]!.date;
  expect(reviewReport(saved, date, 'Observado', '')).toBe(saved);
  const flagged = reviewReport(
    { ...saved, actor: 0, role: 'reviewer' },
    date,
    'Observado',
    'Faltan fotos',
  );
  const approved = reviewReport(flagged, date, 'Aprobado', 'Revisado');
  expect(approved.projects[0]!.reports[0]!.reviews?.length).toBe(2);
  expect(reviewReport(approved, date, 'Observado', 'Revertir')).toBe(approved);
  const file = { name: 'losa.png', uri: 'file:///losa.png', image: true };
  const uploaded = attach(approved, file, 'project')({ ...approved, actor: undefined });
  const restored = decode(JSON.stringify(organize(uploaded, file.uri, 'Nivel 8')));
  expect(restored.projects[0]!.documents[0]!.folder).toBe('Nivel 8');
});

it('shows confirmed memory, pending reviews and due reminders without canceled drafts', () => {
  const plan = transition(propose(start, 'memoria', 'Entrada sur'), 0, 'confirmed');
  const reminder = transition(propose(plan, 'aviso', 'Control'), 1, 'confirmed', {
    date: '2027-02-01',
    interval: 7,
  });
  expect(agenda(reminder.projects[0]!, '2027-01-25')).toHaveLength(1);
  expect(agenda(reminder.projects[0]!, '2027-02-01')).toHaveLength(2);
  const paused = toggleReminder(reminder, log(reminder)[1]!);
  expect(agenda(paused.projects[0]!, '2027-02-01')).toHaveLength(1);
  expect(transition(paused, 1, 'done')).toBe(paused);
  expect(toggleReminder(paused, log(reminder)[1]!)).toBe(paused);
  expect(agenda(toggleReminder(paused, log(paused)[1]!).projects[0]!, '2027-02-01')).toHaveLength(
    2,
  );
  const later = transition(reminder, 1, 'done');
  expect(log(later)[1]?.date).toBe('2027-02-08');
  expect(agenda(later.projects[0]!, '2027-02-01')).toHaveLength(1);
});

it('reuses local team identities and respects pending invitations and read-only profiles', () => {
  const first = assignName(start, ' Ana  Vega ');
  const second = assignName(decode(JSON.stringify(first)), 'ana vega');
  expect(second.projects[0]?.members).toEqual(first.projects[0]?.members);
  expect(second.projects[0]?.tasks[0]?.owner).toBe('Ana Vega');
  expect(log(second)).toHaveLength(1);
  const restricted = { ...second, actor: 0, role: 'reader' as const };
  expect(assignName(restricted, 'Carlos')).toBe(restricted);
  const pending = transition(propose(start, 'equipo', 'Ana'), 0, 'confirmed');
  expect(assignName(pending, 'ana')).toBe(pending);
});

it('separates reminder questions from creation and orders future work by time', () => {
  const later = transition(propose(start, 'aviso', 'Revisar losa'), 0, 'confirmed', {
    date: '2027-02-01',
    time: '14:00',
  });
  const earlier = transition(propose(later, 'aviso', 'Revisar cimbra'), 1, 'confirmed', {
    date: '2027-02-01',
    time: '08:30',
  });
  const site = earlier.projects[0]!;
  expect(upcoming(site, '2027-01-31').map((row) => row.index)).toEqual([1, 0]);
  expect(upcoming(site, '2027-02-01')).toHaveLength(0);
  expect(intent('¿Qué recordatorios tengo?')).toBe('consulta');
  expect(intent('Crear recordatorio de losa')).toBe('aviso');
  expect(answer(site, 'Mis recordatorios')).toMatch(/Losa.*08:30.*cimbra\n.*14:00.*losa/);
});

it('groups a reminder by the selected civil day across midnight and daylight saving', () => {
  const instant = new Date('2026-07-05T06:30:00Z');
  expect(zoneDay('America/Tijuana', '', instant)).toBe('2026-07-04');
  expect(zoneDay('America/Mexico_City', '', instant)).toBe('2026-07-05');
  expect(zoneDay(undefined, '2026-07-05', instant)).toBe('2026-07-05');
});

it('separates scheduling details from the reminder title and preserves the city', () => {
  const row = log(
    propose(start, 'aviso', 'Recuérdame revisar losa cada viernes a las 9 am en Tijuana'),
  )[0];
  expect(row).toMatchObject({
    body: 'Revisar losa en Tijuana',
    interval: 7,
    timeZone: 'America/Tijuana',
    time: '09:00',
  });
});

it('shows invited profiles confirmed notices without personal memory or unconfirmed drafts', () => {
  const privateMemory = transition(propose(start, 'memoria', 'Acceso interno'), 0, 'confirmed');
  const draft = propose(privateMemory, 'aviso', 'Revisión');
  expect(agenda(draft.projects[0]!, '2027-12-31', true)).toEqual([]);
  const published = transition(draft, 1, 'confirmed', { date: '2026-12-21' });
  expect(agenda(published.projects[0]!, '2026-12-21', true).map((r) => r.index)).toEqual([1]);
});
it('keeps resource availability scoped to the site without field citations', () => {
  const next = propose(start, 'consulta', '¿Hay conflictos de recursos en la obra?');
  expect(log(next)[0]).toMatchObject({
    scope: 'project',
    body: expect.stringContaining('Al consultar · No hay equipos'),
    sourceCount: 0,
    reference: '',
  });
});
