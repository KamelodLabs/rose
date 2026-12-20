import { fieldMember, applyPatch, type Workspace } from './model';
import { canReview, type Thread } from './coordination';
import { identity } from './continuity';
type Draft = { taskId: string; reportId?: string; fileIndex?: number; note: string };
function authorName(s: Workspace) {
  if (s.actor === undefined) return 'Campo';
  if (canReview(s) || fieldMember(s)) return s.projects[s.active]?.history?.[s.actor]?.body;
}
export function post(s: Workspace, d: Draft) {
  const p = s.projects[s.active]!;
  const author = authorName(s);
  const task = p.tasks.find((t) => t.activityId === d.taskId);
  if (!author || !task || !d.note.trim()) return s;
  const owner =
    p.members?.find((m) => d.note.includes('@' + m.name))?.name || task.owner || 'Supervisión web';
  const t: Thread = {
    id: identity(),
    kind: 'Consulta',
    taskId: d.taskId,
    reportId: d.reportId,
    fileIndex: d.fileIndex,
    due: task.due,
    owner,
    events: [{ author, note: d.note.trim(), date: new Date().toISOString(), action: 'Abrir' }],
  };
  return applyPatch(s, { threads: [t, ...(p.threads ?? [])] });
}
