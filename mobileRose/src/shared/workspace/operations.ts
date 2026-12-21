import { fileChange } from './library';
import { canReview, includeTeam, team, type Member } from './coordination';
import { entries } from './agent';
import { applyPatch, changeTask, type Project, type Workspace } from './model';

function nameKey(text: string) {
  return text.trim().replace(/\s+/g, ' ').normalize('NFC').toLocaleLowerCase('es');
}
export function matchingMember(members: Member[], name: string) {
  return members.find((m) => nameKey(m.name) === nameKey(name));
}
export function pendingInvite(project: Project, name: string) {
  if (!name.trim()) return false;
  return entries(project).some(
    (e) =>
      e.kind === 'equipo' &&
      ['review', 'paused', 'confirmed'].includes(e.status) &&
      nameKey(e.body) === nameKey(name),
  );
}

export function assignName(s: Workspace, name: string) {
  if (s.actor !== undefined || !name.trim()) return s;
  const project = s.projects[s.active]!;
  if (pendingInvite(project, name)) return s;
  const members = team(project) ?? [];
  const existing = matchingMember(members, name);
  if (existing) return changeTask(s, { owner: existing.name });
  const owner = name.trim().replace(/\s+/g, ' ');
  const member: Member = {
    name: owner,
    role: 'field',
    id: 'mobile-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
  };
  const history = includeTeam([...(project.history ?? [])], [member]);
  return changeTask(applyPatch(s, { members: [...members, member], history }), { owner });
}

export function assign(s: Workspace, index: number) {
  const member = entries(s.projects[s.active]!)[index];
  if (member?.kind !== 'equipo' || member.status !== 'done') return s;
  return changeTask(s, { owner: member.body });
}

export type Decision = {
  reviewer?: string;
  status: 'Observado' | 'Aprobado';
  note: string;
  date: string;
};
function own(s: Workspace, author?: string) {
  const p = s.projects[s.active]!;
  const name = entries(p)[s.actor ?? -1]?.body;
  return author !== undefined && p.members?.find((m) => m.name === name)?.id === author;
}
function lookup(p: Workspace['projects'][number], id: string) {
  const exact = p.reports.find((r) => r.reportId === id);
  if (exact) return exact;
  const legacy = p.reports.filter((r) => r.date === id);
  return legacy.length === 1 ? legacy[0] : undefined;
}
export function mayReviewReport(
  s: Workspace,
  report: Workspace['projects'][number]['reports'][number],
) {
  return (
    report.mode !== 'Incidencia' &&
    canReview(s) &&
    report.author !== s.actor &&
    !own(s, report.authorId) &&
    report.reviews?.[0]?.status !== 'Aprobado'
  );
}
export function reviewReport(s: Workspace, id: string, status: Decision['status'], note: string) {
  const project = s.projects[s.active]!;
  const report = lookup(project, id);
  const member = entries(project)[Number(s.actor)];
  if (!note.trim() || !report || !member || !mayReviewReport(s, report)) return s;
  const review = {
    reviewer: member.body,
    status,
    note: note.trim(),
    date: new Date().toISOString(),
  };
  return applyPatch(s, {
    reports: s.projects[s.active]!.reports.map((r) =>
      r === report ? { ...r, reviews: [review, ...(r.reviews ?? [])] } : r,
    ),
  });
}

export function organize(s: Workspace, uri: string, folder: string) {
  return fileChange(s, uri, folder.trim());
}
