import { fieldMember, applyPatch, type Workspace } from './model';
import { canReview, type Thread } from './coordination';
import { identity } from './continuity';
type Draft = {
  inspection?: { owner: string; due: string; checks: string[] };
  taskId: string;
  reportId?: string;
  fileIndex?: number;
  note: string;
};
function authorName(s: Workspace) {
  if (s.actor === undefined) return 'Campo';
  if (canReview(s) || fieldMember(s)) return s.projects[s.active]?.history?.[s.actor]?.body;
}
function mayInspect(s: Workspace) {
  return s.actor === undefined || canReview(s);
}
function assigned(s: Workspace, d: Draft, owner?: string) {
  const p = s.projects[s.active]!;
  return p.members?.find((m) => d.note.includes('@' + m.name))?.name || owner || 'Supervisión web';
}
export function post(s: Workspace, d: Draft) {
  const p = s.projects[s.active]!;
  const author = authorName(s);
  const task = p.tasks.find((t) => t.activityId === d.taskId);
  if (!author || !task || !d.note.trim()) return s;
  const owner = assigned(s, d, task.owner);
  if (d.inspection && !mayInspect(s)) return s;
  const t: Thread = {
    id: identity(),
    kind: d.inspection ? 'Inspección' : 'Consulta',
    taskId: d.taskId,
    reportId: d.reportId,
    fileIndex: d.fileIndex,
    due: task.due,
    owner,
    ...d.inspection,
    events: [{ author, note: d.note.trim(), date: new Date().toISOString(), action: 'Abrir' }],
  };
  return applyPatch(s, { threads: [t, ...(p.threads ?? [])] });
}
