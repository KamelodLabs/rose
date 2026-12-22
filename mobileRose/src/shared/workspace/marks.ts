import { applyPatch, type Workspace, type Report, type Attachment, type Mark } from './model';
import { canReview } from './coordination';
import { fieldMember } from './model';
export function artist(s: Workspace) {
  if (s.actor === undefined) return 'Campo';
  if (canReview(s)) return s.projects[s.active]?.history?.[s.actor]?.body;
  return fieldMember(s)?.name;
}
export function annotate(
  s: Workspace,
  report: Report,
  file: Attachment,
  points: Mark['points'] | null,
) {
  const author = artist(s);
  const project = s.projects[s.active]!;
  if (!author || !file.image || !report.files.includes(file) || !project.reports.includes(report))
    return s;
  const marks = edit(file.marks ?? [], author, points);
  if (!marks) return s;
  const files = report.files.map((f) => (f === file ? { ...f, marks } : f));
  return applyPatch(s, {
    reports: project.reports.map((r) => (r === report ? { ...r, files } : r)),
  });
}
function edit(marks: Mark[], author: string, points: Mark['points'] | null) {
  if (!points) return marks.at(-1)?.author === author ? marks.slice(0, -1) : undefined;
  if (marks.length >= 48 || !points.length || points.length > 512) return;
  return [...marks, { points, author, date: new Date().toISOString() }];
}
