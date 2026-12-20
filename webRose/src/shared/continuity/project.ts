export type FileRef = { name: string; image: boolean; data: string; folder?: string };
export type Activity = {
  id: string;
  title: string;
  due: string;
  blocked: boolean;
  owner?: string;
};
type Review = { reviewer?: string; date: string; status: 'Observado' | 'Aprobado'; note: string };
export type FieldReport = {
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
export type SharedProject = {
  reminders?: {
    taskId: string;
    body: string;
    date: string;
    time?: string;
    created: string;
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

function attachment(file: FileRef) {
  return (
    typeof file?.name === 'string' &&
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
function validReport(report: FieldReport) {
  return (
    validId(report?.id) &&
    Number.isFinite(Date.parse(report.date)) &&
    [report.title, report.note, report.quantity, report.unit].every((v) => typeof v === 'string') &&
    typeof report.blocked === 'boolean' &&
    Array.isArray(report.files) &&
    report.files.every(attachment) &&
    (report.reviews === undefined ||
      (Array.isArray(report.reviews) && report.reviews.every(validReview)))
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
  if (
    p.reminders !== undefined &&
    (!Array.isArray(p.reminders) ||
      !p.reminders.every((r) => tasks.has(r?.taskId) && validReminder(r)))
  )
    return false;
  return (
    Array.isArray(p.reports) &&
    p.reports.every((r) => validReport(r) && tasks.has(r.taskId)) &&
    unique(p.reports) &&
    Array.isArray(p.documents) &&
    p.documents.every(attachment)
  );
}
function validReminder(r: NonNullable<SharedProject['reminders']>[number]) {
  return (
    typeof r.body === 'string' &&
    typeof r.date === 'string' &&
    typeof r.done === 'boolean' &&
    Number.isFinite(Date.parse(r.created)) &&
    [0, 1, 7].includes(r.interval)
  );
}
export function validChange(change: Change) {
  const p = change?.project;
  return (
    validId(change?.operation) &&
    Number.isSafeInteger(change.base) &&
    change.base >= 0 &&
    validId(p?.id) &&
    typeof p.name === 'string' &&
    !!p.name.trim() &&
    validProjectsRows(p)
  );
}
