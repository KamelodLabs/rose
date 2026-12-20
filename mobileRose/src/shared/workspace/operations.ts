import { entries } from './agent';
import { update, changeTask, type Workspace } from './model';

export function assign(s: Workspace, index: number) {
  const member = entries(s.projects[s.active]!)[index];
  if (member?.kind !== 'equipo' || member.status !== 'done') return s;
  return changeTask(s, { owner: member.body });
}

export type Decision = { status: 'Observado' | 'Aprobado'; note: string; date: string };
export function reviewReport(s: Workspace, id: string, status: Decision['status'], note: string) {
  if (!note.trim()) return s;
  const review = { status, note: note.trim(), date: new Date().toISOString() };
  return update(s, {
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
