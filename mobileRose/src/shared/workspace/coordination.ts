import { ready, type Check, inspect } from '@rose/plan-review/inspection';
import { earnedQuantity } from './ledger';
import { switchInputs, fieldMember, applyPatch, type Workspace, type Project } from './model';
import type { Entry } from './agent';
type Grant = { role: 'reader' | 'reviewer' | 'field'; suspended: boolean };
export type Member = {
  suspended?: boolean;
  changes?: { at: string; from: Grant; to: Grant; device: 'web' | 'mobile' }[];
  company?: string;
  trade?: 'Contratista' | 'Subcontratista' | 'Interno';
  id?: string;
  name: string;
  role: 'reader' | 'reviewer' | 'field';
};
export type Movement = {
  date: string;
  kind: 'Cambio' | 'Compromiso';
  amount: number;
  reason: string;
};
export type Rate = {
  original?: number;
  entries?: Movement[];
  taskId: string;
  quantity: number;
  unit: string;
  price: number;
};
type Message = { author: string; note: string };
export type Claim = Rate & {
  id: string;
  date: string;
  status: 'En revisión' | 'Devuelta' | 'Aprobada';
  decision?: Message & { date: string };
};
export type Thread = {
  checks?: string[];
  id: string;
  taskId: string;
  owner: string;
  due?: string;
  reportId?: string;
  fileIndex?: number;
  activity?: string;
  kind:
    | 'Consulta'
    | 'Inspección'
    | 'Cambio'
    | 'Acuerdo'
    | 'No conformidad'
    | 'Solicitud de información'
    | 'Aprobación';
  events: (Message & { check?: Check; date: string; action: 'Abrir' | Action })[];
};
export type Coordination = {
  members?: Member[];
  rates?: Rate[];
  claims?: Claim[];
  threads?: Thread[];
};

export function memberId(m: Member) {
  return m.id ? m : { ...m, id: 'legacy:' + m.name };
}
export function team(project: Project) {
  const list: Member[] = (project.members ?? []).map(memberId);
  for (const e of project.history ?? []) {
    if (
      e.kind === 'equipo' &&
      (e.prompt !== 'Equipo de obra' || project.members === undefined) &&
      e.status === 'done' &&
      !list.some((m) => m.name === e.body)
    )
      list.push({ id: 'mobile-' + e.created, name: e.body, role: 'reader' });
  }
  return list.length ? list : undefined;
}
export function includeTeam(history: Entry[], members?: Member[]) {
  for (const m of members ?? []) {
    if (history.some((e) => e.kind === 'equipo' && e.status === 'done' && e.body === m.name))
      continue;
    const created = new Date().toISOString();
    history.push({
      kind: 'equipo',
      status: 'done',
      body: m.name,
      task: 0,
      created,
      date: created.slice(0, 10),
      prompt: 'Equipo de obra',
      original: '',
      interval: 0,
      reference: '',
    });
  }
  return history;
}
export type Action =
  | 'Cumplir'
  | 'Verificar cumplimiento'
  | 'Corregir'
  | 'Inspeccionar'
  | 'Cerrar'
  | 'Responder'
  | 'Aceptar'
  | 'Solicitar aclaración'
  | 'Revisar'
  | 'Aprobar solicitud'
  | 'Rechazar solicitud'
  | 'Comentar'
  | 'Resolver'
  | 'Reabrir'
  | 'No conforme'
  | 'Reinspeccionar'
  | 'Conforme'
  | 'Evaluar impacto'
  | 'Aceptar cambio'
  | 'Rechazar cambio';
export function stage(t: Thread) {
  return t.events.filter((e) => e.action !== 'Comentar').at(-1)?.action ?? 'Abrir';
}
const final = [
  'Resolver',
  'Conforme',
  'Aceptar cambio',
  'Rechazar cambio',
  'Verificar cumplimiento',
  'Cerrar',
  'Aceptar',
  'Aprobar solicitud',
  'Rechazar solicitud',
];
function steps(kind: Thread['kind'], last: string): Action[] | undefined {
  switch (kind) {
    case 'Acuerdo':
      return last === 'Cumplir' ? ['Verificar cumplimiento'] : ['Cumplir'];
    case 'No conformidad':
      if (last === 'Inspeccionar') return ['Cerrar', 'No conforme'];
      return last === 'Corregir' ? ['Inspeccionar', 'No conforme'] : ['Corregir'];
    case 'Solicitud de información':
      return last === 'Responder' ? ['Aceptar', 'Solicitar aclaración'] : ['Responder'];
    case 'Aprobación':
      return last === 'Revisar' ? ['Aprobar solicitud', 'Rechazar solicitud'] : ['Revisar'];
  }
}
export function permitted(t: Thread, m?: Member) {
  const actions = transitions(t);
  if (m?.role === 'reader') return [];
  if (m?.role !== 'field') return actions;
  return actions.filter(
    (a) =>
      a === 'Comentar' || (t.owner === m.name && ['Cumplir', 'Corregir', 'Responder'].includes(a)),
  );
}
export function transitions(t: Thread): Action[] {
  const last = stage(t);
  if (final.includes(last)) return ['Reabrir'];
  const next = steps(t.kind, last);
  if (next) return ['Comentar', ...next];
  if (t.kind === 'Consulta') return ['Comentar', 'Resolver'];
  if (t.kind === 'Inspección')
    return last === 'No conforme'
      ? ['Comentar', 'Reinspeccionar']
      : ready(t)
        ? ['Comentar', 'Conforme', 'No conforme']
        : ['Comentar', 'No conforme'];
  return last === 'Evaluar impacto'
    ? ['Comentar', 'Aceptar cambio', 'Rechazar cambio']
    : ['Comentar', 'Evaluar impacto'];
}
export const resolved = (t: Thread) => transitions(t)[0] === 'Reabrir';
type Response = 'Devuelta' | 'Aprobada' | Action;
function inputOwner(s: Workspace) {
  const p = s.projects[s.active]!;
  const name = s.profiles?.[s.active];
  if (!name) return 'personal';
  const id = p.members?.find((m) => m.name === name)?.id;
  return id ? 'id:' + id : 'name:' + name;
}
function switchDrafts(before: Workspace, after: Workspace) {
  const from = before.projects[before.active]!.draftOwner ?? inputOwner(before),
    to = inputOwner(after);
  if (from === to) return after;
  return applyPatch(after, {
    draftOwner: to,
    tasks: after.projects[after.active]!.tasks.map((t) => switchInputs(t, from, to)),
  });
}
export function personalProfile(s: Workspace): Workspace {
  return switchDrafts(s, {
    ...s,
    profiles: { ...s.profiles, [s.active]: '' },
    actor: undefined,
    role: undefined,
  });
}
export function selectProfile(s: Workspace, index: number, role: Member['role']) {
  if (s.actor !== undefined) return s;
  const p = s.projects[s.active]!;
  const entry = p.history?.[index];
  if (entry?.kind !== 'equipo' || entry.status !== 'done') return s;
  const available = team(p);
  if (!available?.some((m) => !m.suspended && m.name === entry.body)) return s;
  const members = available.map((m) =>
    m.name === entry.body ? { ...m, id: m.id ?? 'mobile-' + entry.created, role } : m,
  );
  return switchDrafts(s, {
    ...applyPatch(s, { members }),
    profiles: { ...s.profiles, [s.active]: entry.body },
    actor: index,
    role,
  });
}
export function refreshProfile(before: Workspace, next: Workspace) {
  if (before.actor === undefined) return next;
  const p = next.projects[next.active]!;
  const name = before.profiles?.[before.active];
  const person = p.members?.find((m) => m.name === name);
  if (
    !person ||
    person.suspended ||
    (before.projects[before.active]!.draftOwner ?? inputOwner(before)) !== inputOwner(next)
  ) {
    const from = before.projects[before.active]!.draftOwner ?? inputOwner(before);
    const tasks = p.tasks.map((task) => switchInputs(task, from, 'revoked'));
    const restricted = applyPatch({ ...next, role: 'reader' }, { tasks, draftOwner: 'revoked' });
    return before.access === 'guest'
      ? { ...endSession(restricted), invitationEnded: true }
      : restricted;
  }
  return { ...next, role: person.role };
}
function profileIndex(p: Project, name?: string) {
  return (
    p.history?.findIndex((e) => e.kind === 'equipo' && e.status === 'done' && e.body === name) ?? -1
  );
}
function differentOwner(s: Workspace) {
  const owner = s.projects[s.active]!.draftOwner;
  return !!owner && owner !== inputOwner(s);
}
export function restoreProfile(s: Workspace): Workspace {
  const p = s.projects[s.active]!;
  const name = s.profiles?.[s.active];
  const actor = profileIndex(p, name);
  const member = p.members?.find((m) => m.name === name);
  if (actor < 0) return name ? personalProfile(s) : { ...s, actor: undefined, role: undefined };
  if (member?.suspended || differentOwner(s)) return { ...s, actor, role: 'reader' };
  return { ...s, actor, role: member?.role ?? 'reader' };
}
export function endSession(state: Workspace): Workspace {
  const s = personalProfile(state);
  return { ...s, access: 'closed', personalSite: state.personalSite ?? state.active };
}
export function enterPersonal(state: Workspace): Workspace {
  const active = state.personalSite ?? state.active;
  return personalProfile({
    ...state,
    active,
    access: undefined,
    personalSite: undefined,
    invitationEnded: undefined,
  });
}
export function validInvitation(state: Workspace) {
  if (state.access !== 'guest') return true;
  const p = state.projects[state.active]!;
  const name = state.profiles?.[state.active];
  const member = p.members?.find((m) => m.name === name);
  return (
    !!member &&
    !member.suspended &&
    member.role === state.role &&
    state.actor === profileIndex(p, name) &&
    p.draftOwner === inputOwner(state)
  );
}
export function enterInvitation(state: Workspace, active: number, id: string): Workspace {
  const p = state.projects[active];
  if (!p || state.access !== 'closed') return state;
  const member = team(p)?.find((m) => !m.suspended && m.id === id);
  if (!member) return state;
  const index = profileIndex(p, member.name);
  if (index < 0) return state;
  const s = personalProfile({ ...state, active });
  const next = selectProfile(s, index, member.role);
  if (next.actor === undefined) return state;
  return { ...next, access: 'guest', invitationEnded: undefined };
}
export function canReview(s: Workspace) {
  if (s.actor === undefined || s.role !== 'reviewer') return false;
  const p = s.projects[s.active]!;
  const member = p.history?.[s.actor];
  return (
    member?.kind === 'equipo' &&
    member.status === 'done' &&
    (p.members?.find((m) => m.name === member.body)?.role ?? s.role) === 'reviewer'
  );
}
const unit = (u: string) => u.trim().toLowerCase().replace('²', '2').replace('³', '3');
export function supported(p: Project, c: Claim) {
  const rate = p.rates?.find((r) => r.taskId === c.taskId);
  if (!rate || rate.price !== c.price || unit(rate.unit) !== unit(c.unit)) return false;
  const reserved = (p.claims ?? [])
    .filter((r) => r.taskId === c.taskId && r.status !== 'Devuelta')
    .reduce((s, r) => s + r.quantity, 0);
  const earned = earnedQuantity(p, rate) ?? 0;
  return Number((Math.min(rate.quantity, earned) - reserved).toFixed(6)) >= 0;
}
function reviewer(s: Workspace) {
  const p = s.projects[s.active]!;
  if (s.role === 'reader') return;
  if (s.actor === undefined) return 'Campo';
  const member = p.history?.[s.actor];
  if (!member || !canReview(s)) return;
  return member.body;
}
function responseAuthor(s: Workspace, id: string, action: Response) {
  if (s.role !== 'field') return reviewer(s);
  const member = fieldMember(s);
  const t = s.projects[s.active]!.threads?.find((t) => t.id === id);
  if (t && member && permitted(t, member).some((a) => a === action)) return member.name;
}
export function respondToItem(s: Workspace, id: string, action: Response, note: string) {
  const author = responseAuthor(s, id, action);
  if (!author || !note.trim()) return s;
  const p = s.projects[s.active]!;
  const message = {
    note: note.trim(),
    date: new Date().toISOString(),
    author,
  };
  if (action === 'Aprobada' || action === 'Devuelta') {
    const claim = p.claims?.find((c) => c.id === id);
    if (claim?.status !== 'En revisión') return s;
    if (action === 'Aprobada' && !supported(p, claim)) return s;
    return applyPatch(s, {
      claims: p.claims!.map((c) => (c === claim ? { ...c, status: action, decision: message } : c)),
    });
  }
  return recordEvent(s, id, action, message);
}
function recordEvent(
  s: Workspace,
  id: string,
  action: Action,
  message: Message & { date: string },
) {
  const p = s.projects[s.active]!;
  const item = p.threads?.find((t) => t.id === id);
  if (!item || !transitions(item).includes(action)) return s;
  return applyPatch(s, {
    threads: p.threads!.map((t) =>
      t === item ? { ...t, events: [...t.events, { ...message, action }] } : t,
    ),
  });
}

export function recordCheck(s: Workspace, id: string, check: Check, note: string) {
  const p = s.projects[s.active]!;
  const item = p.threads?.find((t) => t.id === id);
  const author = reviewer(s);
  if (!author || !item || s.role === 'field') return s;
  const event = inspect(item, check, author, note);
  if (!event) return s;
  return applyPatch(s, {
    threads: p.threads!.map((t) => (t === item ? { ...t, events: [...t.events, event] } : t)),
  });
}
