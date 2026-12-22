import { sequence } from '@rose/plan-review/sequence';
import { validAudit } from '@rose/plan-review';
import { validMonitor } from './monitor';
import { validReportDraft } from './report-range';
import { zoneName, zones } from './zones';
import { shiftText, asksShift, shiftAnswer, validShift, type Shift } from './shift';
import { costAnswer } from './ledger';
import type { Coordination, Member } from './coordination';
import { decisions } from './decisions';
import { windowError, earliest, shift, type Planning, type PlanFields } from './planning';
import {
  holds,
  impact,
  asksIncidents,
  incidentRows,
  incidentSummary,
  type Digest,
  type Issue,
} from './workday';
import type { Decision } from './operations';
import type { Entry } from './agent';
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
export type Attachment = {
  marks?: Mark[];
  filing?: { date: string; title: string; tags: string; note: string; folder: string }[];
  folder?: string;
  name: string;
  uri: string;
  image: boolean;
  taskId?: string;
  version?: number;
  added?: string;
};
type Mode = 'Avance' | 'Incidencia' | 'Evidencia';
type Draft = {
  shiftLog?: Shift;
  note: string;
  quantity: string;
  unit: string;
  files: Attachment[];
};
type FieldInput = Draft & {
  mode?: Mode;
  stopsWork?: boolean;
  drafts?: Partial<Record<Mode, Draft>>;
};
export type Task = FieldInput & {
  privateInputs?: Record<string, FieldInput>;
  plan?: PlanFields;
  duration?: number;
  milestone?: boolean;
  after?: string[];
  baseline?: string;
  done?: boolean;
  activityId?: string;
  owner?: string;
  title: string;
  due: string;
  blocked: boolean;
};
export type Report = Task & {
  issue?: Issue;
  reportId?: string;
  authorId?: string;
  authorName?: string;
  author?: number;
  reviews?: Decision[];
  date: string;
};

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
export type Project = Coordination & {
  site?: SiteInfo;
  draftOwner?: string;
  planning?: Planning;
  digests?: Digest[];
  privateCopy?: boolean;
  outbox?: { operation: string; snapshot: Project; rejected?: boolean };
  link?: { id: string; version: number; signature: string };
  history?: Entry[];
  name: string;
  selected: number;
  tasks: Task[];
  reports: Report[];
  documents: Attachment[];
};
export type Workspace = {
  agendaWindows?: Record<string, number>;
  access?: 'closed' | 'guest';
  invitationEnded?: boolean;
  personalSite?: number;
  favorites?: number[];
  recent?: number[];
  profiles?: Record<number, string>;
  actor?: number;
  role?: 'reader' | 'reviewer' | 'field';
  version: 1;
  active: number;
  projects: Project[];
};
export const initial: Workspace = { version: 1, active: 0, projects: [] };

const blank = { shiftLog: undefined, note: '', quantity: '', unit: '', files: [] };
export function switchInputs(task: Task, from: string, to: string): Task {
  if (from === to) return task;
  const { note, quantity, unit, files, shiftLog, mode, stopsWork, drafts } = task;
  const privateInputs = { ...task.privateInputs };
  if (note || quantity || unit || files.length || shiftLog || stopsWork || drafts)
    privateInputs[from] = { note, quantity, unit, files, shiftLog, mode, stopsWork, drafts };
  const input = privateInputs[to];
  delete privateInputs[to];
  return {
    ...task,
    ...blank,
    mode: undefined,
    stopsWork: undefined,
    drafts: undefined,
    ...input,
    privateInputs,
  };
}
function task(title: string, due = ''): Task {
  return { ...blank, title: title.trim(), due, blocked: false };
}

export function createProject(state: Workspace, name: string, first: string): Workspace {
  const duplicate = state.projects.some((p) => p.name.toLowerCase() === name.trim().toLowerCase());
  if (!name.trim() || duplicate) return state;
  const project: Project = {
    name: name.trim(),
    selected: 0,
    tasks: [task(first.trim() || 'General de obra')],
    reports: [],
    documents: [],
  };
  return { ...state, active: state.projects.length, projects: [...state.projects, project] };
}

export function update(state: Workspace, patch: Partial<Project>): Workspace {
  if (state.actor !== undefined && Object.keys(patch).some((k) => k !== 'selected')) return state;
  return applyPatch(state, patch);
}
export function applyPatch(state: Workspace, patch: Partial<Project>): Workspace {
  return {
    ...state,
    projects: state.projects.map((p, i) => (i === state.active ? { ...p, ...patch } : p)),
  };
}

export function appendSchedule(
  state: Workspace,
  project: Project,
  rows: { title: string; due: string }[],
) {
  if (state.projects[state.active] !== project || !rows.length) return state;
  const tasks = project.tasks.concat(rows.map((r) => task(r.title, r.due)));
  return update(state, { tasks, selected: project.tasks.length });
}

export function addTask(state: Workspace, title: string, due: string) {
  const { tasks } = state.projects[state.active]!;
  if (!title.trim() || tasks.some((t) => t.title.toLowerCase() === title.trim().toLowerCase()))
    return state;
  return update(state, { tasks: [...tasks, task(title, due.trim())], selected: tasks.length });
}

// Keep the active draft in the original journal fields. Park only inactive drafts.
function switchMode(task: Task, mode: Mode) {
  const from = task.mode ?? 'Avance';
  if (from === mode) return task;
  const { note, files, quantity, unit, shiftLog } = task;
  const drafts = { ...task.drafts, [from]: { note, files, quantity, unit, shiftLog } };
  const incoming = drafts[mode] ?? blank;
  delete drafts[mode];
  return { ...task, ...incoming, shiftLog: incoming.shiftLog, mode, drafts };
}

export function dateAllowed(tasks: Task[], index: number, due: string) {
  const selected = tasks[index]!;
  if (windowError(selected, due)) return false;
  if (due && (!Number.isFinite(Date.parse(due)) || shift(selected, due, 0) !== due)) return false;
  return tasks.every((t, i) =>
    (t.after ?? []).every((id) => {
      if (index !== i && id !== selected.activityId) return true;
      const before = index === i ? tasks.find((a) => a.activityId === id)?.due : due;
      const end = index === i ? due : t.due;
      return !!before && end >= earliest(t, id, before);
    }),
  );
}
export function fieldMember(s: Workspace) {
  if (s.role !== 'field' || s.actor === undefined) return;
  const p = s.projects[s.active]!;
  const entry = p.history?.[s.actor];
  return p.members?.find((m) => m.name === entry?.body && m.role === 'field');
}
function capturePatch(s: Workspace, patch: Partial<Project>) {
  return fieldMember(s) ? applyPatch(s, patch) : update(s, patch);
}
export function changeTask(state: Workspace, patch: Partial<Task>) {
  const { tasks, selected } = state.projects[state.active]!;
  if (patch.due !== undefined && !dateAllowed(tasks, selected, patch.due)) return state;
  const task = tasks[selected]!;
  if (
    state.actor !== undefined &&
    Object.keys(patch).some(
      (k) => !['mode', 'shiftLog', 'files', 'quantity', 'note', 'unit', 'stopsWork'].includes(k),
    )
  )
    return state;
  const active = patch.mode ? switchMode(task, patch.mode) : task;
  return capturePatch(state, {
    tasks: tasks.map((t, i) => (i === selected ? { ...active, ...patch } : t)),
  });
}

export function canSubmit(t: Task) {
  if (t.mode === 'Incidencia') return !!t.note.trim();
  if (t.mode === 'Evidencia') return !!t.files.length;
  return Boolean(
    t.note.trim() &&
    t.unit.trim() &&
    /^\d{1,9}([.,]\d{1,3})?$/.test(t.quantity) &&
    (t.blocked || Number(t.quantity.replace(',', '.')) > 0),
  );
}

function authorship(state: Workspace) {
  const member = fieldMember(state);
  return {
    reportId: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    authorId: member?.id ?? 'personal-mobile',
    authorName: member?.name ?? 'Campo',
  };
}
function incident(task: Task) {
  if (task.mode === 'Incidencia') return { blocks: task.stopsWork === true, events: [] };
}
export function finish(state: Workspace, date = new Date().toISOString()) {
  const p = state.projects[state.active]!;
  const current = p.tasks[p.selected]!;
  if (!canSubmit(current)) return state;

  const issue = current.mode === 'Incidencia';
  const evidence = current.mode === 'Evidencia';
  const blocked = (issue && current.stopsWork === true) || current.blocked;
  const count = issue || evidence;
  const { drafts, privateInputs, ...submitted } = current;
  const report = {
    ...submitted,
    issue: incident(current),
    ...authorship(state),
    date,
    author: state.actor,
    blocked,
    note: current.note.trim() || current.files.map((f) => f.name).join(', '),
    quantity: count ? '1' : current.quantity,
    unit: issue ? 'incidencia' : evidence ? 'evidencia' : current.unit,
  };
  return capturePatch(state, {
    tasks: p.tasks.map((t) =>
      t === current
        ? {
            ...current,
            privateInputs,
            ...blank,
            drafts,
            blocked,
            stopsWork: issue ? undefined : current.stopsWork,
          }
        : t,
    ),
    reports: [report, ...p.reports],
  });
}
export function resolveBlock(state: Workspace, note: string) {
  const p = state.projects[state.active]!;
  const task = p.tasks[p.selected]!;
  if (!task.blocked || !note.trim()) return state;
  const report: Report = {
    ...blank,
    ...authorship(state),
    title: task.title,
    due: task.due,
    activityId: task.activityId,
    blocked: false,
    note: note.trim(),
    quantity: '1',
    unit: 'resolución',
    date: new Date().toISOString(),
    author: state.actor,
  };
  return update(changeTask(state, { blocked: false }), { reports: [report, ...p.reports] });
}

export function sameTask(r: Report, t: Pick<Task, 'activityId' | 'title'>) {
  return r.activityId && t.activityId ? r.activityId === t.activityId : r.title === t.title;
}
export function recentReports(reports: Report[], task?: Pick<Task, 'activityId' | 'title'>) {
  const top: { report: Report; time: number }[] = [];
  for (const report of reports) {
    if (task && !sameTask(report, task)) continue;
    const time = Date.parse(report.date);
    if (!Number.isFinite(time)) continue;
    const index = top.findIndex((item) => item.time < time);
    if (index >= 0) top.splice(index, 0, { report, time });
    else if (top.length < 3) top.push({ report, time });
    if (top.length > 3) top.pop();
  }
  return top.map((item) => item.report);
}
function blockingNote(project: Project, task: Task) {
  const latest = project.reports.find(
    (r) => sameTask(r, task) && (holds(r) || (!r.mode && r.unit === 'incidencia' && r.blocked)),
  );
  return latest ? task.title + ': ' + latest.note : task.title;
}
const progress = /avance|progreso|c[oó]mo (?:vamos|va\b|avanza)/i;
export const asksSource =
  /^[¿\s]*(?:de d[oó]nde (?:sale|viene)(?: eso)?|fuentes?|ver fuente)[?.\s]*$/i;
function scopedReports(p: Project, query: string) {
  const all = /\bobra\b/i.test(query);
  const target = impactTask(p, query);
  return all ? p.reports : p.reports.filter((r) => sameTask(r, target));
}
export function conversationLog(p: Project) {
  return (p.history ?? [])
    .map((item, index) => ({ item, index }))
    .filter(
      ({ item }) =>
        !(item.kind === 'equipo' && item.prompt === 'Equipo de obra' && item.status === 'done'),
    )
    .sort((a, b) => Date.parse(a.item.created) - Date.parse(b.item.created));
}
export function priorTurn(p: Project) {
  return conversationLog(p).findLast(
    ({ item: e }) => e.task === p.selected || e.scope === 'project',
  )?.item;
}
function priorSources(p: Project) {
  const prior = priorTurn(p);
  if (prior?.sourceIds?.length) {
    const byId = new Map(p.reports.map((r) => [r.reportId, r]));
    return prior.sourceIds.flatMap((id) => byId.get(id) ?? []);
  }
  if (!prior?.sourceId) return [];
  return p.reports.filter((r) => r.reportId === prior.sourceId);
}
export function sourceReports(p: Project, query: string) {
  if (asksIncidents(query)) return incidentRows(scopedReports(p, query));
  if (/recordatorio|alerta/i.test(query)) return [];
  if (asksSource.test(query)) return priorSources(p);
  if (/impacto|consecuencia|retras[ao]|incidencia/i.test(query)) {
    const task = impactTask(p, query);
    return p.reports.filter((r) => sameTask(r, task) && holds(r));
  }
  const rows = scopedReports(p, query);
  if (asksShift(query)) return newestFirst(rows.filter((r) => shiftText(r.shiftLog))).slice(0, 1);
  const related = progress.test(query) ? rows.filter(measured) : rows;
  if (totalsQuery(query)) return readings(related);
  const eligible = /evidencia|foto|documento/i.test(query)
    ? related.filter((r) => r.files.length > 0)
    : related;
  return newestFirst(eligible);
}
export function totalsQuery(query: string) {
  return (
    progress.test(query) &&
    !/[úu]ltim|foto|evidencia|documento|recordatorio|alerta|impacto|incidencia|riesgo|bloque/i.test(
      query,
    )
  );
}
function group(r: Report) {
  const unit = r.unit.trim().replace(/^m2$/i, 'm²').replace(/^m3$/i, 'm³');
  const status = r.reviews?.[0]?.status ?? 'Pendiente';
  return { key: JSON.stringify([r.activityId ?? r.title, status, unit]), unit, status };
}
function readings(rows: Report[]) {
  const seen = new Set<string>();
  return rows
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .filter((r) => {
      if (!r.quantity.trim() || !Number.isFinite(Number(r.quantity.replace(',', '.'))))
        return false;
      const { unit, key } = group(r);
      if (unit !== '%') return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
function breakdown(rows: Report[]) {
  const totals = new Map<string, { report: Report; value: number }>();
  for (const report of rows) {
    const { key } = group(report);
    const value = (totals.get(key)?.value ?? 0) + Number(report.quantity.replace(',', '.'));
    totals.set(key, { report, value });
  }
  const body = Array.from(totals.values(), ({ report, value }) => {
    const { unit, status } = group(report);
    return [
      report.title,
      status,
      unit === '%' ? 'Última lectura' : '',
      value.toLocaleString('es-MX', { maximumFractionDigits: 8 }) + ' ' + unit,
    ]
      .filter(Boolean)
      .join(' · ');
  }).join('\n');
  const recent = rows[0];
  return recent && rows.length > totals.size
    ? body + '\nÚltimo registro · ' + recent.title + ' · ' + recent.quantity + ' ' + recent.unit
    : body;
}
function newestFirst(rows: Report[]) {
  let index = 0;
  let latest = -Infinity;
  rows.forEach((row, i) => {
    const time = Date.parse(row.date);
    if (time > latest) {
      latest = time;
      index = i;
    }
  });
  return index ? [rows[index]!, ...rows.slice(0, index), ...rows.slice(index + 1)] : rows;
}
function worksiteAnswer(p: Project, query: string) {
  const scope = /\bobra\b/i.test(query) ? p.name : impactTask(p, query).title;
  if (/responsable|cargo/i.test(query))
    return p.tasks.map((t) => t.title + ' · ' + (t.owner || 'Sin responsable')).join('\n');
  if (/recordatorio|alerta/i.test(query)) return reminderSummary(p, query);
  if (scope !== p.name || /bloque|riesgo/i.test(query)) return;
  const last = sourceReports(p, query)[0];
  if (!last) return p.name + ' · Sin reportes para esta consulta.';
  return p.name + ' · ' + last.title + ' · ' + last.quantity + ' ' + last.unit + ' · ' + last.note;
}
function measured(r: Report) {
  return r.mode ? r.mode === 'Avance' : !/^(incidencia|evidencia|resolución)$/i.test(r.unit);
}
export function impactTask(p: Project, query: string) {
  const words = ' ' + query.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ';
  return (
    p.tasks
      .filter((t) =>
        words.includes(' ' + t.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ') + ' '),
      )
      .sort((a, b) => b.title.length - a.title.length)[0] ?? p.tasks[p.selected]!
  );
}
function projectDecision(p: Project, query: string) {
  const scope = /\bobra\b/i.test(query) ? undefined : impactTask(p, query).activityId;
  return costAnswer(p, query, scope) ?? decisions(p, query, scope);
}
export function answer(p: Project, query: string) {
  if (asksSource.test(query)) {
    const rows = sourceReports(p, query);
    if (rows.length > 1) return breakdown(rows);
    const record = rows[0];
    return record
      ? [record.title, record.quantity + ' ' + record.unit, record.note].filter(Boolean).join(' · ')
      : 'La respuesta anterior no tiene un reporte disponible.';
  }
  if (asksIncidents(query)) return incidentSummary(p, sourceReports(p, query));
  if (asksShift(query)) return shiftAnswer(sourceReports(p, query)[0]);
  const decision = projectDecision(p, query);
  if (!decision && totalsQuery(query)) {
    const text = breakdown(sourceReports(p, query));
    if (text) return text;
  }
  return decision ?? fieldAnswer(p, query);
}
function fileCount(p: Project, t: Task) {
  const files = p.reports.filter((r) => sameTask(r, t)).flatMap((r) => r.files);
  const label = files.length === 1 ? ' archivo en reportes y ' : ' archivos en reportes y ';
  return files.length + label + t.files.length + ' en borrador.';
}
function fieldAnswer(p: Project, query: string) {
  if (/impacto|consecuencia|retras[ao]|incidencia/i.test(query))
    return impact(p.tasks, impactTask(p, query), query);
  const broader = worksiteAnswer(p, query);
  if (broader) return broader;
  const t = impactTask(p, query);
  const last = sourceReports(p, query)[0];
  const context = t.title + ' · ' + (t.blocked ? 'Bloqueada' : 'En seguimiento');
  const summary = last
    ? 'Último reporte: ' + last.quantity + ' ' + last.unit + '. ' + last.note
    : 'Sin reportes registrados.';
  if (progress.test(query)) return context + '\n' + summary;
  if (/evidencia|foto|documento/i.test(query)) return context + '\n' + fileCount(p, t);
  if (/bloque|riesgo/i.test(query)) {
    return blockingSummary(p);
  }
  if (/resumen|reporte|estado|plan|tarea/i.test(query)) return context + '\n' + summary;
  return 'Solo puedo consultar avances, bloqueos y evidencias de esta obra. Prueba con «Resumen».';
}

function blockingSummary(p: Project) {
  const blocked = p.tasks.filter((item) => item.blocked);
  return blocked.length
    ? 'Bloqueos: ' + blocked.map((item) => blockingNote(p, item)).join('\n')
    : 'No hay bloqueos registrados en ' + p.name + '.';
}
function list<T>(value: unknown, valid: (item: T) => boolean) {
  return Array.isArray(value) && value.every(valid);
}
function validFiling(f: Attachment) {
  const edits = f.filing;
  return (
    edits === undefined ||
    (Array.isArray(edits) &&
      edits.every((edit) =>
        [edit?.date, edit?.folder, edit?.tags, edit?.note, edit?.title].every(
          (value) => typeof value === 'string',
        ),
      ))
  );
}
function attachment(f: Attachment) {
  return (
    validMarks(f.marks) &&
    validFiling(f) &&
    typeof f.uri === 'string' &&
    (f.uri.startsWith('file:') || f.uri.startsWith('duspine:')) &&
    (f.folder === undefined || typeof f.folder === 'string') &&
    typeof f.name === 'string' &&
    typeof f.image === 'boolean'
  );
}
function validDraft(d: Draft) {
  return (
    !!d &&
    validShift(d.shiftLog) &&
    [d.note, d.quantity, d.unit].every((v) => typeof v === 'string') &&
    list(d.files, attachment)
  );
}
function validDrafts(t: FieldInput) {
  if (t.drafts === undefined) return true;
  return (
    !!t.drafts &&
    typeof t.drafts === 'object' &&
    !Array.isArray(t.drafts) &&
    Object.entries(t.drafts).every(
      ([k, v]) =>
        k !== (t.mode ?? 'Avance') &&
        ['Avance', 'Incidencia', 'Evidencia'].includes(k) &&
        validDraft(v),
    )
  );
}
function validInput(input: FieldInput) {
  return (
    validDraft(input) &&
    validDrafts(input) &&
    (input.mode === undefined || ['Avance', 'Incidencia', 'Evidencia'].includes(input.mode)) &&
    (input.stopsWork === undefined || typeof input.stopsWork === 'boolean')
  );
}
function validTask(t: Task) {
  return (
    validInput(t) &&
    typeof t.title === 'string' &&
    typeof t.due === 'string' &&
    (t.owner === undefined || typeof t.owner === 'string') &&
    typeof t.blocked === 'boolean' &&
    (t.privateInputs === undefined || Object.values(t.privateInputs).every(validInput))
  );
}
function validSchedule(e: Entry) {
  return (
    (e.timeZone === undefined || zones.includes(e.timeZone)) &&
    (e.suspended === undefined || typeof e.suspended === 'boolean') &&
    [0, 1, 7].includes(e.interval)
  );
}
function validEntry(e: Entry) {
  return (
    [
      'consulta',
      'meta',
      'aviso',
      'memoria',
      'visita',
      'informe',
      'fecha',
      'equipo',
      'asignar',
      'control',
    ].includes(e.kind) &&
    ['review', 'paused', 'confirmed', 'canceled', 'undone', 'done'].includes(e.status) &&
    (e.sourceCount === undefined || Number.isInteger(e.sourceCount)) &&
    Number.isInteger(e.task) &&
    [e.body, e.prompt, e.created, e.date, e.original, e.reference].every(
      (v) => typeof v === 'string',
    ) &&
    validMonitor(e.monitor) &&
    validAudit(e.audit) &&
    validSchedule(e) &&
    validReportDraft(e.reportDraft)
  );
}
function validRole(role: string) {
  return ['reader', 'reviewer', 'field'].includes(role);
}
function validMember(m: Member) {
  if (typeof m?.name !== 'string' || !validRole(m.role)) return false;
  if (m.suspended !== undefined && typeof m.suspended !== 'boolean') return false;
  if (m.changes === undefined) return true;
  return (
    Array.isArray(m.changes) &&
    m.changes.every(
      (c) =>
        Number.isFinite(Date.parse(c?.at)) &&
        ['web', 'mobile'].includes(c.device) &&
        [c.from, c.to].every((g) => typeof g?.suspended === 'boolean' && validRole(g.role)),
    )
  );
}
function validPortfolio(p: Project) {
  return validSite(p.site) && (p.members === undefined || list(p.members, validMember));
}
function validProject(p: Project) {
  if (!validPortfolio(p)) return false;
  return (
    typeof p.name === 'string' &&
    (p.history === undefined ||
      list(p.history, (e: Entry) => validEntry(e) && !!p.tasks[e.task])) &&
    list(p.tasks, validTask) &&
    Number.isInteger(p.selected) &&
    !!p.tasks[p.selected]! &&
    list(p.documents, attachment) &&
    list(
      p.reports,
      (r: Report) =>
        validTask(r) &&
        Number.isFinite(Date.parse(r.date)) &&
        (r.reviews === undefined ||
          list(
            r.reviews,
            (d: Decision) =>
              typeof d.note === 'string' &&
              ['Aprobado', 'Observado'].includes(d.status) &&
              Number.isFinite(Date.parse(d.date)),
          )),
    )
  );
}

// Before mode isolation, changing to an incident hid progress-only measurements.
function migrateDraft(task: Task): Task {
  if (task.drafts || !task.mode || task.mode === 'Avance' || !(task.quantity || task.unit))
    return task;
  const { quantity, unit } = task;
  return { ...task, quantity: '', unit: '', drafts: { Avance: { ...blank, quantity, unit } } };
}

export function assertWorkspace(parsed: Workspace) {
  if (
    parsed.version !== 1 ||
    !list(parsed.projects, validProject) ||
    !Number.isInteger(parsed.active) ||
    !parsed.projects[parsed.active]
  )
    throw new Error('Invalid workspace');
}

export function decode(source: string): Workspace {
  const parsed: Workspace = JSON.parse(source);
  assertWorkspace(parsed);
  for (const project of parsed.projects) project.tasks = project.tasks.map(migrateDraft);
  return parsed;
}

export function attach(origin: Workspace, file: Attachment, scope: 'task' | 'project') {
  return (state: Workspace) => {
    const p = state.projects[state.active]!;
    if (state.active !== origin.active) return state;
    if (scope === 'project') {
      const versions = p.documents.filter(
        (d) =>
          d.name === file.name &&
          (d.folder || '') === (file.folder || '') &&
          d.taskId === file.taskId,
      );
      const version = 1 + Math.max(0, ...versions.map((d) => d.version ?? 1));
      return update(state, {
        documents: [{ ...file, version, added: new Date().toISOString() }, ...p.documents],
      });
    }
    if (p.selected !== origin.projects[origin.active]!.selected) return state;
    const task = p.tasks[p.selected]!;
    if (
      (task.mode ?? 'Avance') !==
      (origin.projects[origin.active]!.tasks[p.selected]!.mode ?? 'Avance')
    )
      return state;
    return changeTask(state, { files: [...task.files, file] });
  };
}

function propagate(tasks: Task[], source: Task, due: string) {
  const rows = tasks.map((t) => ({ ...t }));
  const first = rows[tasks.indexOf(source)]!;
  first.due = due;
  const { order, byId, error } = sequence(rows, (t) => t.activityId ?? t.title);
  if (error) throw Error(error);
  const changed = new Set([first]);
  for (const row of order) {
    const original = row.due;
    for (const id of row.after ?? []) {
      const parent = byId.get(id)!;
      if (changed.has(parent)) moveSuccessor(row, parent, id);
    }
    if (row.due !== original) changed.add(row);
  }
  return rows;
}
function moveSuccessor(child: Task, parent: Task, id: string) {
  if (!parent.due) throw Error('Esta actividad tiene sucesoras y necesita una fecha.');
  const required = earliest(child, id, parent.due);
  if (required <= child.due) return;
  if (child.done) throw Error('No se puede desplazar una actividad terminada: ' + child.title);
  child.due = required;
}
export function dateProposal(tasks: Task[], source: Task, due: string) {
  try {
    if (due && shift(source, due, 0) !== due) throw Error('Elige un día laborable.');
    const rows = propagate(tasks, source, due);
    for (const row of rows) {
      const error = windowError(row);
      if (error) throw Error(error);
    }
    const changes = rows.flatMap((row, i) =>
      row.due !== tasks[i]!.due ? [{ before: tasks[i]!, after: row }] : [],
    );
    if (!dateAllowed(rows, tasks.indexOf(source), due))
      throw Error('Revisa las fechas y esperas de las predecesoras.');
    return { rows, changes };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

function reminderSummary(p: Project, query: string) {
  const task = impactTask(p, query);
  const scoped = !/\bobra\b/i.test(query) && query.toLowerCase().includes(task.title.toLowerCase());
  return (
    p.history
      ?.filter(
        (e) =>
          e.kind === 'aviso' &&
          !e.suspended &&
          e.status === 'confirmed' &&
          (!scoped || p.tasks[e.task] === task),
      )
      .sort((a, b) => (a.date + (a.time || '24:00')).localeCompare(b.date + (b.time || '24:00')))
      .map((e) =>
        [
          p.tasks[e.task]?.title,
          new Date(e.date + 'T12:00:00').toLocaleDateString('es-MX', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
          e.time,
          e.timeZone && zoneName(e.timeZone),
          e.body,
        ]
          .filter(Boolean)
          .join(' · '),
      )
      .join('\n') || 'Sin recordatorios pendientes.'
  );
}
