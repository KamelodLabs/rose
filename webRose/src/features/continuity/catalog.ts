import { fileCitations, evidenceLabel } from '@rose/plan-review/filing';
import { technical } from './formats';
import type { FileRef, SharedProject, FieldReport, Filing } from '@/shared/continuity/project';

// Both clients prepend imports. Count from the oldest within each timestamp
// so a batch or an undated legacy file remains addressable after later imports.
export function documentAnchors(files: FileRef[]) {
  const counts = new Map<string, number>();
  return files
    .slice()
    .reverse()
    .map((file) => {
      const stamp = encodeURIComponent(file.added || 'legacy');
      const sequence = (counts.get(stamp) ?? 0) + 1;
      counts.set(stamp, sequence);
      return 'document-v2-' + stamp + '-' + sequence;
    })
    .reverse();
}
type Source = { anchor?: string; file: FileRef; report?: FieldReport; date: string; task?: string };
function describeSource(item: Source, activity: SharedProject['tasks'][number] | undefined) {
  const label = evidenceLabel(item.file, activity?.title, item.report?.files);
  const authors = [activity?.owner, item.report?.authorName].filter((s): s is string => !!s);
  return { label, authors };
}
export function catalog(p: SharedProject) {
  const lookup = fileCitations(p.turns ?? []);
  const anchors = documentAnchors(p.documents);
  const docs: Source[] = p.documents.map((file, i) => ({
    anchor: anchors[i],
    file,
    date: file.added ?? '',
    task: file.taskId,
  }));
  for (const report of p.reports) {
    for (const file of report.files)
      docs.push({ file, report, date: report.date, task: report.taskId });
  }
  const tasks = new Map(p.tasks.map((t) => [t.id, t]));
  const resolve = (id?: string) => (id ? tasks.get(id) : undefined);
  return docs
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((item) => {
      const activity = resolve(item.task);
      const { authors, label } = describeSource(item, activity);
      const turns = item.report ? lookup(item.report.id) : [];
      const entry = item.file.filing?.[0];
      const terms = [
        label,
        item.file.name,
        item.file.folder,
        activity?.title,
        item.report?.note,
        item.report?.mode,
        ...authors,
        ...turns.map((t) => t.prompt),
        entry?.title,
        entry?.note,
        entry?.tags,
      ];
      return { ...item, label, activity, authors, turns, terms: terms.join(' ').toLowerCase() };
    });
}
export type Item = ReturnType<typeof catalog>[number];
export type Filters = {
  text: string;
  folder: string;
  kind: string;
  owner: string;
  date: string;
  task: string;
};
export const reset: Filters = { text: '', folder: '', kind: '', owner: '', date: '', task: '' };

function matchesFile(item: Item, f: Filters) {
  if (f.folder && (item.file.folder || '') !== f.folder) return false;
  return !f.kind || f.kind === category(item.file);
}
export function filterFiles(all: Item[], f: Filters) {
  return all.filter((item) => {
    if (!matchesFile(item, f)) return false;
    if (f.task && f.task !== item.task) return false;
    if (f.owner && !item.authors.includes(f.owner)) return false;
    if (f.date && new Date(item.date).toLocaleDateString('sv-SE') !== f.date) return false;
    return item.terms.includes(f.text.trim().toLowerCase());
  });
}
function sameFolder(a: FileRef, b: FileRef) {
  return a.name === b.name && (a.folder ?? '') === (b.folder ?? '') && a.taskId === b.taskId;
}
export function revisions(p: SharedProject, file: FileRef) {
  return p.documents
    .filter((d) => sameFolder(file, d))
    .sort((a, b) => (b.version ?? 1) - (a.version ?? 1));
}
export function applyFiling(p: SharedProject, item: Item, edit: Filing) {
  const update = (f: FileRef) =>
    f === item.file ? { ...f, folder: edit.folder, filing: [edit, ...(f.filing ?? [])] } : f;
  if (item.report)
    return {
      ...p,
      reports: p.reports.map((r) => (r === item.report ? { ...r, files: r.files.map(update) } : r)),
    };
  const target = { ...item.file, folder: edit.folder };
  if (!sameFolder(target, item.file) && revisions(p, target).length) return null;
  return {
    ...p,
    documents: p.documents.map((d) => {
      if (!sameFolder(item.file, d)) return d;
      if (d === item.file) return update(d);
      if ((d.folder ?? '') === edit.folder) return d;
      const move = {
        title: d.name,
        tags: '',
        note: '',
        ...d.filing?.[0],
        date: edit.date,
        folder: edit.folder,
      };
      return { ...d, folder: edit.folder, filing: [move, ...(d.filing ?? [])] };
    }),
  };
}

export function asksFiles(query: string) {
  return (
    /\b(archivos?|documentos?|pdfs?|planos?|carpetas?)\b/i.test(query) &&
    !/(?:impacto|reprogram|cambia la fecha|incidencia|recordatorio)/i.test(query)
  );
}
export function simplify(term: string) {
  return term
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
export function fileTerms(prompt: string, title?: string) {
  const stop = new Set(
    'dentro contenido texto que contengan contienen menciona mencionan donde aparece muestra muestrame ensena ensename abre busca buscar ver dame los las un una de del la el en para con por mi esta toda obra archivos archivo documentos documento carpetas carpeta pdf pdfs'.split(
      ' ',
    ),
  );
  const words = (' ' + simplify(prompt) + ' ').replace(' ' + simplify(title ?? '') + ' ', ' ');
  return words
    .split(' ')
    .filter((x) => x && !stop.has(x))
    .join(' ');
}
export function fileResults(
  p: SharedProject,
  task: string | undefined,
  query: string,
  pdf: boolean,
) {
  const terms = simplify(query).split(' ').filter(Boolean);
  return catalog(p).filter((item) => {
    if (task && item.task !== task) return false;
    if (pdf && !/\.pdf$/i.test(item.file.name)) return false;
    const text = simplify(item.terms);
    return terms.every((term) => text.includes(term));
  });
}

function category(file: FileRef) {
  if (file.image) return 'Imagen';
  return technical(file.name) ? 'Otros formatos' : 'PDF';
}
