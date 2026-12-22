import { fileCitations, evidenceLabel } from '@rose/plan-review/filing';
import { shiftText } from './shift';
import { technical } from './formats';
import {
  sameTask,
  update,
  type Project,
  type Workspace,
  type Attachment,
  type Report,
} from './model';

type Source = { file: Attachment; report?: Report };
export type Metadata = { title: string; tags: string; note: string };
export function indexFiles(p: Project) {
  const lookup = fileCitations(
    (p.history ?? []).map((e) => ({
      prompt: e.prompt,
      created: e.created,
      reportId: e.sourceId,
      sourceIds: e.sourceIds,
      reference: e.reference,
    })),
  );
  const sources: Source[] = p.documents.map((file) => ({ file }));
  p.reports.forEach((report) => report.files.forEach((file) => sources.push({ file, report })));
  const tasks = new Map(p.tasks.map((t) => [t.activityId, t]));
  const migrated = p.tasks.every((t) => t.activityId);
  function resolve({ file, report }: Source) {
    if (!report) return file.taskId ? tasks.get(file.taskId) : undefined;
    if (migrated && report.activityId) return tasks.get(report.activityId);
    return p.tasks.find((t) => sameTask(report, t));
  }
  return sources
    .map((source) => describe(source, lookup, resolve(source)))
    .sort((a, b) => b.date.localeCompare(a.date));
}
function searchable(file: Attachment) {
  const entry = file.filing?.[0];
  return [file.name, file.folder, entry?.title, entry?.note, entry?.tags];
}
function describe(
  { file, report }: Source,
  lookup: ReturnType<typeof fileCitations>,
  task: Project['tasks'][number] | undefined,
) {
  const owners = [task?.owner, report?.authorName].filter((s): s is string => !!s);
  const cited = report ? lookup(report.reportId, report.date) : [];
  const date = report?.date ?? file.added ?? '';
  const label = evidenceLabel(file, task?.title, report?.files);
  const terms = [
    label,
    ...searchable(file),
    ...reportTerms(report),
    task?.title,
    ...owners,
    ...cited.map((c) => c.prompt),
  ]
    .join(' ')
    .toLowerCase();
  return { file, label, report, task, owners, date, cited, terms };
}
export type Indexed = ReturnType<typeof describe>;
export const allFilters = { kind: 'Todo', owner: '', activity: '', date: '', recent: false };
export function matches(item: Indexed, f: typeof allFilters) {
  if (f.kind !== 'Todo' && f.kind !== category(item.file)) return false;
  if (f.owner && !item.owners.includes(f.owner)) return false;
  if (f.activity && item.task?.title !== f.activity) return false;
  return !f.date || new Date(item.date).toLocaleDateString('sv-SE') === f.date;
}
function sameSeries(file: Attachment, other: Attachment) {
  return (
    file.name === other.name &&
    file.taskId === other.taskId &&
    (file.folder || '') === (other.folder || '')
  );
}
export function previous(p: Project, file: Attachment) {
  return p.documents
    .filter((f) => sameSeries(f, file) && (f.version ?? 1) < (file.version ?? 1))
    .sort((a, b) => (b.version ?? 1) - (a.version ?? 1))[0];
}
function annotate(file: Attachment, folder: string, meta?: Metadata) {
  const prior = file.filing ?? [];
  const entry = {
    title: file.name,
    tags: '',
    note: '',
    ...prior[0],
    ...meta,
    date: new Date().toISOString(),
    folder,
  };
  return { ...file, folder, filing: [entry, ...prior] };
}
export function fileChange(s: Workspace, uri: string, folder: string, meta?: Metadata) {
  const p = s.projects[s.active]!;
  const source = p.documents.find((d) => d.uri === uri);
  if (!source) {
    const report = p.reports.find((r) => r.files.some((f) => f.uri === uri));
    if (!report) return s;
    const files = report.files.map((f) => (f.uri === uri ? annotate(f, folder, meta) : f));
    return update(s, { reports: p.reports.map((r) => (r === report ? { ...r, files } : r)) });
  }
  const move = (source.folder || '') !== folder;
  if (move && p.documents.some((d) => sameSeries({ ...source, folder }, d))) return s;
  return update(s, {
    documents: p.documents.map((d) => {
      if (d.uri === uri) return annotate(d, folder, meta);
      return move && sameSeries(source, d) ? annotate(d, folder) : d;
    }),
  });
}

export function asksFiles(query: string) {
  return (
    /\b(archivos?|documentos?|pdfs?|planos?|carpetas?)\b/i.test(query) &&
    !/(?:impacto|reprogram|cambia la fecha|incidencia|recordatorio)/i.test(query)
  );
}
function simplify(term: string) {
  return term
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
export function fileTerms(prompt: string, title?: string) {
  const stop = new Set(
    'muestra muestrame ensena ensename abre busca buscar ver dame los las un una de del la el en para con por mi esta toda obra archivos archivo documentos documento carpetas carpeta pdf pdfs'.split(
      ' ',
    ),
  );
  const words = (' ' + simplify(prompt) + ' ').replace(' ' + simplify(title ?? '') + ' ', ' ');
  return words
    .split(' ')
    .filter((x) => !stop.has(x))
    .join(' ');
}
export function fileResults(p: Project, task: string | undefined, query: string, pdf: boolean) {
  const terms = simplify(query).split(' ').filter(Boolean);
  return indexFiles(p).filter((item) => {
    if (task && (item.task?.activityId ?? item.task?.title) !== task) return false;
    if (pdf && !/\.pdf$/i.test(item.file.name)) return false;
    const text = simplify(item.terms);
    return terms.every((term) => text.includes(term));
  });
}

function category(file: Attachment) {
  if (file.image) return 'Fotos';
  return technical(file.name) ? 'Otros' : 'PDF';
}

export function compareBytes(a: Uint8Array, b: Uint8Array) {
  if (!a.length || !b.length) return 'Faltan datos para comparar los archivos.';
  const equal = a.length === b.length && a.every((value, i) => value === b[i]);
  if (equal) return 'Contenido idéntico · ' + a.length.toLocaleString('es-MX') + ' bytes';
  return (
    'Contenido distinto · ' +
    a.length.toLocaleString('es-MX') +
    ' y ' +
    b.length.toLocaleString('es-MX') +
    ' bytes'
  );
}

function reportTerms(report?: Report) {
  return [report?.note, shiftText(report?.shiftLog), report?.mode];
}
