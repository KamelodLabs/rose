import { applyPatch, type Workspace, type Project } from './model';
import type { Entry } from './agent';
export type Member = { name: string; role: 'reader' | 'reviewer' };
export type Rate = { taskId: string; quantity: number; unit: string; price: number };
type Message = { author: string; note: string };
export type Claim = Rate & {
  id: string;
  date: string;
  status: 'En revisión' | 'Devuelta' | 'Aprobada';
  decision?: Message & { date: string };
};
export type Thread = {
  id: string;
  taskId: string;
  owner: string;
  kind: 'Consulta' | 'Inspección' | 'Cambio';
  events: (Message & { date: string; action: 'Abrir' | 'Comentar' | 'Resolver' | 'Reabrir' })[];
};
export type Coordination = {
  members?: Member[];
  rates?: Rate[];
  claims?: Claim[];
  threads?: Thread[];
};

export function team(project: Project) {
  const list: Member[] = [...(project.members ?? [])];
  for (const e of project.history ?? []) {
    if (e.kind === 'equipo' && e.status === 'done' && !list.some((m) => m.name === e.body))
      list.push({ name: e.body, role: 'reader' });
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
export const resolved = (t: Thread) =>
  t.events.filter((e) => e.action !== 'Comentar').at(-1)?.action === 'Resolver';
type Response = 'Devuelta' | 'Aprobada' | 'Comentar' | 'Resolver' | 'Reabrir';
function reviewer(s: Workspace) {
  const p = s.projects[s.active]!;
  if (s.role === 'reader') return;
  if (s.actor === undefined) return 'Campo';
  const member = p.history?.[s.actor];
  if (member?.kind !== 'equipo' || member.status !== 'done' || s.role !== 'reviewer') return;
  return member.body;
}
export function respondToItem(s: Workspace, id: string, action: Response, note: string) {
  const author = reviewer(s);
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
    return applyPatch(s, {
      claims: p.claims!.map((c) => (c === claim ? { ...c, status: action, decision: message } : c)),
    });
  }
  return recordEvent(s, id, action, message);
}
function recordEvent(
  s: Workspace,
  id: string,
  action: 'Comentar' | 'Resolver' | 'Reabrir',
  message: Message & { date: string },
) {
  const p = s.projects[s.active]!;
  const item = p.threads?.find((t) => t.id === id);
  if (!item || resolved(item) !== (action === 'Reabrir')) return s;
  return applyPatch(s, {
    threads: p.threads!.map((t) =>
      t === item ? { ...t, events: [...t.events, { ...message, action }] } : t,
    ),
  });
}
