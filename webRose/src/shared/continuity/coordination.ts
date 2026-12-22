import { inspectionSummary } from '@rose/plan-review/inspection';
import { ready, type Check, validChecks } from '@rose/plan-review/inspection';
import { earnedQuantity } from './ledger';
import type { SharedProject } from './project';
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
export function decisions(p: Coordination, query: string, taskId?: string) {
  if (
    !/inspecci|decisi|acuerdo|conversaci|menci[oó]n|propo[nr]|prop[oó]n|tareas? pendientes/i.test(
      query,
    )
  )
    return;
  const propose = /prop[oó]n|propon|tareas? pendientes/i.test(query);
  const inspection = /inspecci/i.test(query);
  const pending = propose || /pendient/i.test(query);
  const list = (p.threads ?? []).filter(
    (t) =>
      (!inspection || t.kind === 'Inspección') &&
      (!taskId || t.taskId === taskId) &&
      (!pending || !final.includes(stage(t))),
  );
  if (!list.length) return 'Sin conversaciones para este alcance.';
  return list
    .map((t) => {
      const last = t.events.at(-1)!;
      const title = t.events[0]!.note;
      const summary = [title, last.note !== title ? last.note : '', inspectionSummary(t)]
        .filter(Boolean)
        .join(' → ');
      return [
        propose ? 'Tarea propuesta: ' + title : t.kind + ': ' + summary,
        t.owner,
        t.due || 'Sin fecha',
        stage(t),
        last.author,
      ].join(' · ');
    })
    .join('\n');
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
export function closed(thread: Thread) {
  return transitions(thread)[0] === 'Reabrir';
}
export function reply<T extends Coordination>(
  p: T,
  id: string,
  action: Action,
  message: Message,
): T {
  const thread = p.threads?.find((t) => t.id === id);
  if (!thread || !message.note.trim() || !transitions(thread).includes(action)) return p;
  const event = { ...message, action, date: new Date().toISOString() };
  return {
    ...p,
    threads: p.threads!.map((t) => (t === thread ? { ...t, events: [...t.events, event] } : t)),
  };
}
export function decide<T extends SharedProject>(
  p: T,
  id: string,
  status: 'Devuelta' | 'Aprobada',
  message: Message,
): T {
  const claim = p.claims?.find((c) => c.id === id);
  if (claim?.status !== 'En revisión' || (status === 'Devuelta' && !message.note.trim())) return p;
  if (status === 'Aprobada' && !supported(p, claim)) return p;
  const decision = { ...message, date: new Date().toISOString() };
  return { ...p, claims: p.claims!.map((c) => (c === claim ? { ...c, status, decision } : c)) };
}

const normalize = (u: string) => u.trim().toLowerCase().replace('²', '2').replace('³', '3');
export function supported(p: SharedProject, c: Claim) {
  const r = p.rates?.find((r) => r.taskId === c.taskId);
  return (
    !!r && r.price === c.price && normalize(r.unit) === normalize(c.unit) && balance(p, r) >= 0
  );
}
export function available(p: SharedProject, rate: Rate) {
  return Math.max(0, balance(p, rate));
}
function balance(p: SharedProject, rate: Rate) {
  const earned = earnedQuantity(p, rate) ?? 0;
  const reserved = (p.claims ?? [])
    .filter((c) => c.taskId === rate.taskId && c.status !== 'Devuelta')
    .reduce((sum, c) => sum + c.quantity, 0);
  return Number((Math.min(rate.quantity, earned) - reserved).toFixed(6));
}
function validRate(r: Rate, tasks: Set<string>) {
  return (
    tasks.has(r?.taskId) &&
    typeof r.unit === 'string' &&
    !!r.unit.trim() &&
    [r.price, r.quantity].every((v) => Number.isFinite(v) && v > 0) &&
    Number.isFinite(r.price * r.quantity)
  );
}
function validMessage(e: Message & { date: string }) {
  return (
    typeof e?.author === 'string' &&
    typeof e.note === 'string' &&
    Number.isFinite(Date.parse(e.date))
  );
}
function validThread(t: Thread, tasks: Set<string>) {
  return (
    tasks.has(t?.taskId) &&
    validChecks(t) &&
    typeof t.id === 'string' &&
    typeof t.owner === 'string' &&
    [
      'Consulta',
      'Inspección',
      'Cambio',
      'Acuerdo',
      'No conformidad',
      'Solicitud de información',
      'Aprobación',
    ].includes(t.kind) &&
    Array.isArray(t.events) &&
    t.events.length > 0 &&
    t.events.every(
      (e) =>
        validMessage(e) &&
        [
          'Abrir',
          'Cumplir',
          'Verificar cumplimiento',
          'Corregir',
          'Inspeccionar',
          'Cerrar',
          'Responder',
          'Aceptar',
          'Solicitar aclaración',
          'Revisar',
          'Aprobar solicitud',
          'Rechazar solicitud',
          'Comentar',
          'Resolver',
          'Reabrir',
          'Conforme',
          'No conforme',
          'Reinspeccionar',
          'Evaluar impacto',
          'Aceptar cambio',
          'Rechazar cambio',
        ].includes(e.action),
    )
  );
}
function optional<T>(items: T[] | undefined, test: (v: T) => boolean) {
  return items === undefined || (Array.isArray(items) && items.every(test));
}
function validGrant(g: Grant) {
  return typeof g?.suspended === 'boolean' && ['reader', 'reviewer', 'field'].includes(g.role);
}
function validMember(m: Member) {
  return (
    typeof m?.name === 'string' &&
    validGrant({ role: m.role, suspended: m.suspended ?? false }) &&
    optional(
      m.changes,
      (c) =>
        Number.isFinite(Date.parse(c?.at)) &&
        validGrant(c.from) &&
        validGrant(c.to) &&
        ['web', 'mobile'].includes(c.device),
    )
  );
}
export function validCoordination(p: Coordination, tasks: Set<string>) {
  return (
    optional(p.members, validMember) &&
    optional(p.rates, (r) => validRate(r, tasks)) &&
    optional(p.threads, (t) => validThread(t, tasks)) &&
    optional(
      p.claims,
      (c) =>
        validRate(c, tasks) &&
        typeof c.id === 'string' &&
        Number.isFinite(Date.parse(c.date)) &&
        ['En revisión', 'Aprobada', 'Devuelta'].includes(c.status) &&
        (c.decision === undefined || validMessage(c.decision)),
    )
  );
}
