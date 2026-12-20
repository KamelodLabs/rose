import { canReview } from './coordination';
import { entries } from './agent';
import { applyPatch, update, changeTask, type Workspace } from './model';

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
export function reviewReport(s: Workspace, id: string, status: Decision['status'], note: string) {
  const project = s.projects[s.active]!;
  const report = project.reports.find((r) => r.date === id);
  const member = entries(project)[s.actor ?? -1];
  if (
    !note.trim() ||
    !report ||
    report.author === s.actor ||
    !member ||
    !canReview(s) ||
    report.reviews?.[0]?.status === 'Aprobado'
  )
    return s;
  const review = {
    reviewer: member.body,
    status,
    note: note.trim(),
    date: new Date().toISOString(),
  };
  return applyPatch(s, {
    reports: s.projects[s.active]!.reports.map((r) =>
      r.date === id ? { ...r, reviews: [review, ...(r.reviews ?? [])] } : r,
    ),
  });
}

export function organize(s: Workspace, uri: string, folder: string) {
  return update(s, {
    documents: s.projects[s.active]!.documents.map((f) =>
      f.uri === uri ? { ...f, folder: folder.trim() } : f,
    ),
  });
}
