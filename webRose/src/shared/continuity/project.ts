import { validAudit, type Audit } from '@rose/plan-review';
import { validMonitor, type Monitor } from './monitor';
import { validReportDraft, type ReportDraft } from './report-range';
import { zones } from './zones';
import { validShift, type Shift } from './shift';
import type { Digest, Issue } from './workday';
import type { Planning, PlanFields } from './calendar';
export type Filing = { date: string; title: string; tags: string; note: string; folder: string };
export type Mark = { author: string; date: string; points: [number, number][] };
function validMark(mark: Mark) {
  return (
    typeof mark?.author === 'string' &&
    typeof mark.date === 'string' &&
    Array.isArray(mark.points) &&
    mark.points.length > 0 &&
    mark.points.length <= 512 &&
    mark.points.every(
      (pair) =>
        Array.isArray(pair) &&
        pair.length === 2 &&
        pair.every((n) => Number.isInteger(n) && n >= 0 && n <= 10000),
    )
  );
}
function validMarks(marks?: Mark[]) {
  return (
    marks === undefined || (Array.isArray(marks) && marks.length <= 48 && marks.every(validMark))
  );
}
export type FileRef = {
  marks?: Mark[];
  filing?: Filing[];
  name: string;
  image: boolean;
  data: string;
  folder?: string;
  taskId?: string;
  version?: number;
  added?: string;
};
export type Activity = {
  plan?: PlanFields;
  duration?: number;
  milestone?: boolean;
  after?: string[];
  baseline?: string;
  done?: boolean;
  id: string;
  title: string;
  due: string;
  blocked: boolean;
  owner?: string;
};
type Review = { reviewer?: string; date: string; status: 'Observado' | 'Aprobado'; note: string };
export type FieldReport = {
  shiftLog?: Shift;
  issue?: Issue;
  authorId?: string;
  authorName?: string;
  mode?: 'Avance' | 'Incidencia' | 'Evidencia';
  id: string;
  taskId: string;
  title: string;
  date: string;
  quantity: string;
  unit: string;
  blocked: boolean;
  note: string;
  files: FileRef[];
  reviews?: Review[];
};
export type Turn = {
  reportDraft?: ReportDraft;
  created: string;
  prompt: string;
  body: string;
  scope: 'project' | 'task';
  taskId: string;
  original: string;
  reportId?: string;
  inspectionIds?: string[];
  sourceIds?: string[];
  dateChanges?: { id: string; before: string; after: string }[];
  kind: 'consulta' | 'fecha' | 'aviso' | 'informe' | 'meta';
  audit?: Audit;
  monitor?: Monitor;
  alarm?: { date: string; time?: string; timeZone?: string; interval: number };
  status: 'done' | 'review' | 'paused' | 'confirmed' | 'undone' | 'canceled';
};
import { validCoordination, type Coordination } from './coordination';
export { available, reply, decide } from './coordination';
type SiteInfo = {
  organization: string;
  location: string;
  stage: string;
  archived: boolean;
  changed: string;
};
function validSite(site?: SiteInfo) {
  return (
    site === undefined ||
    (!!site &&
      typeof site.archived === 'boolean' &&
      [site.organization, site.location, site.stage, site.changed].every(
        (v) => typeof v === 'string' && v.length <= 150,
      ) &&
      Number.isFinite(Date.parse(site.changed)))
  );
}
export type SharedProject = Coordination & {
  site?: SiteInfo;
  planning?: Planning;
  digests?: Digest[];
  turns?: Turn[];
  reminders?: {
    taskId: string;
    body: string;
    date: string;
    time?: string;
    created: string;
    timeZone?: string;
    suspended?: boolean;
    interval: number;
    done: boolean;
  }[];
  id: string;
  name: string;
  tasks: Activity[];
  reports: FieldReport[];
  documents: FileRef[];
};
export type Snapshot = { version: number; project: SharedProject };
export type Change = { base: number; operation: string; project: SharedProject };

function validId(id: unknown) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{6,100}$/.test(id);
}

function validFiling(values?: Filing[]) {
  if (values === undefined) return true;
  return (
    Array.isArray(values) &&
    values.every(
      (v) =>
        Number.isFinite(Date.parse(v?.date)) &&
        [v.folder, v.tags, v.note, v.title].every((text) => typeof text === 'string'),
    )
  );
}
function attachment(file: FileRef) {
  return (
    typeof file?.name === 'string' &&
    validMarks(file.marks) &&
    validFiling(file.filing) &&
    [file.folder, file.added, file.taskId].every(
      (value) => value === undefined || typeof value === 'string',
    ) &&
    typeof file.image === 'boolean' &&
    typeof file.data === 'string' &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(file.data)
  );
}
function validActivity(task: Activity) {
  return (
    validId(task?.id) &&
    typeof task.title === 'string' &&
    !!task.title.trim() &&
    typeof task.due === 'string' &&
    typeof task.blocked === 'boolean' &&
    (task.owner === undefined || typeof task.owner === 'string')
  );
}
function validReview(review: Review) {
  return (
    typeof review?.note === 'string' &&
    ['Observado', 'Aprobado'].includes(review.status) &&
    Number.isFinite(Date.parse(review.date))
  );
}
function validIssue(issue?: Issue) {
  if (issue === undefined) return true;
  return (
    typeof issue?.blocks === 'boolean' &&
    Array.isArray(issue.events) &&
    issue.events.every(
      (event) =>
        ['Revisar', 'Atender', 'Verificar', 'Cerrar', 'Reabrir'].includes(event?.step) &&
        [event.reason, event.author, event.authorId].every(
          (v) => typeof v === 'string' && v.trim(),
        ) &&
        Number.isFinite(Date.parse(event.date)),
    )
  );
}
function validCorrection(c: Digest['correction']) {
  return (
    !c ||
    (validId(c.source) &&
      Number.isInteger(c.version) &&
      typeof c.note === 'string' &&
      typeof c.author === 'string' &&
      typeof c.authorId === 'string')
  );
}
function validNarrative(d: Digest) {
  return (
    (d.focusTask === undefined || typeof d.focusTask === 'string') &&
    (d.summary === undefined || (typeof d.summary === 'string' && d.summary.length <= 8000)) &&
    (d.request === undefined || typeof d.request === 'string')
  );
}
function validDigest(d: Digest, ids: Set<string>) {
  return (
    validId(d?.id) &&
    validNarrative(d) &&
    validCorrection(d.correction) &&
    Number.isInteger(d.version) &&
    Number.isFinite(Date.parse(d.from)) &&
    Number.isFinite(Date.parse(d.to)) &&
    Array.isArray(d.lines) &&
    d.lines.length > 0 &&
    d.lines.every(
      (l) =>
        ids.has(l?.source) &&
        typeof l.title === 'string' &&
        typeof l.text === 'string' &&
        Number.isFinite(Date.parse(l.date)),
    )
  );
}
function validDigests(p: SharedProject) {
  if (p.digests === undefined) return true;
  const ids = new Set(p.reports.map((r) => r.id));
  return (
    Array.isArray(p.digests) && p.digests.every((d) => validDigest(d, ids)) && unique(p.digests)
  );
}
function validDecisions(reviews?: Review[]) {
  return reviews === undefined || (Array.isArray(reviews) && reviews.every(validReview));
}
function validReport(report: FieldReport) {
  return (
    validId(report?.id) &&
    validShift(report.shiftLog) &&
    validIssue(report.issue) &&
    Number.isFinite(Date.parse(report.date)) &&
    [report.title, report.note, report.quantity, report.unit].every((v) => typeof v === 'string') &&
    typeof report.blocked === 'boolean' &&
    Array.isArray(report.files) &&
    report.files.every(attachment) &&
    validDecisions(report.reviews)
  );
}
function unique(rows: { id: string }[]) {
  return new Set(rows.map((row) => row.id)).size === rows.length;
}
function validTasks(tasks: Activity[]) {
  return Array.isArray(tasks) && tasks.length > 0 && tasks.every(validActivity) && unique(tasks);
}
function validProjectsRows(p: SharedProject) {
  if (!validTasks(p.tasks)) return false;
  const tasks = new Set(p.tasks.map((t) => t.id));
  if (!validCoordination(p, tasks) || !validTurns(p.turns, tasks)) return false;
  if (
    p.reminders !== undefined &&
    (!Array.isArray(p.reminders) ||
      !p.reminders.every((r) => tasks.has(r?.taskId) && validReminder(r)))
  )
    return false;
  return (
    validReports(p, tasks) &&
    validDigests(p) &&
    Array.isArray(p.documents) &&
    p.documents.every(attachment)
  );
}
function validReports(p: SharedProject, tasks: Set<string>) {
  return (
    Array.isArray(p.reports) &&
    p.reports.every((r) => validReport(r) && tasks.has(r.taskId)) &&
    unique(p.reports)
  );
}
function validCitations(t: Turn) {
  return validSources(t.sourceIds) && validSources(t.inspectionIds);
}
function validSources(ids: unknown) {
  return (
    ids === undefined ||
    (Array.isArray(ids) &&
      ids.every((id) => typeof id === 'string' && id.length > 0) &&
      new Set(ids).size === ids.length)
  );
}
function validDates(rows: Turn['dateChanges']) {
  if (rows === undefined) return true;
  if (!Array.isArray(rows)) return false;
  return rows.every(
    (r) =>
      validId(r?.id) &&
      [r.before, r.after].every(
        (s) =>
          s === '' ||
          (typeof s === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(s) &&
            Number.isFinite(Date.parse(s))),
      ),
  );
}
function validTurnKind(t: Turn) {
  if (t.kind === 'meta') return !!t.monitor && validMonitor(t.monitor);
  if (t.kind !== 'aviso') return ['consulta', 'fecha', 'informe'].includes(t.kind);
  return (
    !!t.alarm &&
    typeof t.alarm.date === 'string' &&
    (t.alarm.time === undefined || typeof t.alarm.time === 'string') &&
    (t.alarm.timeZone === undefined || zones.includes(t.alarm.timeZone)) &&
    [0, 1, 7].includes(t.alarm.interval)
  );
}
function validTurns(turns: Turn[] | undefined, tasks: Set<string>) {
  if (turns === undefined) return true;
  if (!Array.isArray(turns)) return false;
  return turns.every(
    (t) =>
      tasks.has(t?.taskId) &&
      validCitations(t) &&
      validDates(t.dateChanges) &&
      validTurnKind(t) &&
      validAudit(t.audit) &&
      validReportDraft(t.reportDraft) &&
      ['done', 'review', 'paused', 'confirmed', 'undone', 'canceled'].includes(t.status) &&
      [t.body, t.prompt, t.original, t.created].every((v) => typeof v === 'string') &&
      Number.isFinite(Date.parse(t.created)),
  );
}
function validReminder(r: NonNullable<SharedProject['reminders']>[number]) {
  return (
    typeof r.body === 'string' &&
    typeof r.date === 'string' &&
    typeof r.done === 'boolean' &&
    (r.timeZone === undefined || zones.includes(r.timeZone)) &&
    (r.suspended === undefined || typeof r.suspended === 'boolean') &&
    Number.isFinite(Date.parse(r.created)) &&
    [0, 1, 7].includes(r.interval)
  );
}
function validSiteName(p: SharedProject) {
  return typeof p.name === 'string' && !!p.name.trim() && validSite(p.site);
}
export function validChange(change: Change) {
  const p = change?.project;
  return (
    validId(change?.operation) &&
    Number.isSafeInteger(change.base) &&
    change.base >= 0 &&
    validId(p?.id) &&
    validSiteName(p) &&
    validProjectsRows(p)
  );
}
