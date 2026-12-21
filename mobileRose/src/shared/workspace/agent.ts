import { inspectionAnswer, inspectionSources } from '@rose/plan-review/inspection';
import { comparesPlan, planAnswer } from '@rose/plan-review/progress';
import { progressAt, booking } from './planning';
import {
  resourceSummary,
  resourceScan,
  asksResources,
  asksReview,
  begin,
  checkpoint,
  type Audit,
} from '@rose/plan-review';
import { mobilePlan } from './program-review';
import { monitorFor, watchIntent, type Monitor } from './monitor';
import type { ReportDraft } from './report-range';
import { zoneDay } from './zones';
import { dateProposal } from './date-proposal';
import { asksFiles } from './library';
import { reminder, reminderTitle, validTime } from './calendar';
import {
  sameTask,
  answer,
  update,
  totalsQuery,
  sourceReports,
  asksSource,
  priorTurn,
  impactTask,
  type Project,
  type Workspace,
} from './model';

export const kinds = {
  consulta: 'Consulta',
  meta: 'Objetivo',
  fecha: 'Reprogramar',
  aviso: 'Recordatorio',
  memoria: 'Memoria',
  visita: 'Visita',
  informe: 'Informe',
  equipo: 'Invitación',
  asignar: 'Responsable',
  control: 'Revisión',
};
export type Kind = keyof typeof kinds;
type Status = 'review' | 'paused' | 'confirmed' | 'canceled' | 'undone' | 'done';
export type Entry = {
  sourceId?: string;
  inspectionIds?: string[];
  sourceIds?: string[];
  dateChanges?: { id: string; before: string; after: string }[];
  scope?: 'project' | 'task';
  kind: Kind;
  status: Status;
  task: number;
  prompt: string;
  body: string;
  created: string;
  original: string;
  date: string;
  time?: string;
  periodReport?: boolean;
  reportDraft?: ReportDraft;
  sharedReminder?: boolean;
  audit?: Audit;
  monitor?: Monitor;
  timeZone?: string;
  suspended?: boolean;
  interval: number;
  reference: string;
  sourceCount?: number;
};
export const entries = (p: Project) => p.history ?? [];
export const today = () => {
  const date = new Date();
  return new Date(date.valueOf() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export function nextDate(date: string, days: number) {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function isDate(date: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    nextDate(date, 0) === date
  );
}
function queryDraft(p: Project, prompt: string) {
  const task = p.tasks[p.selected]!;
  if (asksResources(prompt))
    return (
      'Al consultar · ' +
      resourceSummary(
        resourceScan(p.tasks.map(booking), /\bobra\b/i.test(prompt) ? undefined : booking(task).id),
      )
    );
  if (asksFiles(prompt)) return 'Archivos · ' + (/\bobra\b/i.test(prompt) ? p.name : task.title);
  return answer(p, prompt);
}
export function personalNotes(p: Project, task: number, guest: boolean) {
  if (guest) return '';
  return entries(p)
    .filter((e) => e.kind === 'memoria' && e.status === 'confirmed' && e.task === task)
    .slice(-3)
    .map((e) => e.body)
    .join('\n');
}
export function draft(p: Project, kind: Kind, prompt: string) {
  const task = p.tasks[p.selected]!;
  if (kind === 'memoria') return prompt.trim().replace(remember, '');
  if (kind === 'aviso') return reminderTitle(prompt);
  if (kind === 'consulta') return queryDraft(p, prompt);
  if (kind === 'fecha') return prompt.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? task.due;
  return kind === 'informe' ? taskReport(p) : prompt;
}
function taskReport(p: Project) {
  const task = p.tasks[p.selected]!;
  const recent = p.reports.filter((r) => sameTask(r, task)).slice(0, 5);
  const evidence = recent.map(
    (r) => r.date.slice(0, 10) + ' · ' + r.quantity + ' ' + r.unit + ' · ' + r.note,
  );
  return [
    p.name + ' / ' + task.title,
    task.blocked ? 'Bloqueada' : 'En seguimiento',
    task.due ? 'Objetivo: ' + task.due : 'Sin fecha',
    ...evidence,
    recent.length ? '' : 'Sin reportes registrados.',
  ]
    .filter(Boolean)
    .join('\n');
}
function citations(p: Project, kind: Kind, prompt: string) {
  if ([asksResources, asksFiles].some((match) => match(prompt)))
    return { reference: '', sourceCount: 0 };
  const records = sourceReports(p, prompt);
  const source = kind === 'consulta' ? records[0] : undefined;
  return {
    sourceIds:
      source && (totalsQuery(prompt) || /de d[oó]nde|fuente/i.test(prompt))
        ? records.flatMap((r) => r.reportId ?? [])
        : undefined,
    sourceId: source?.reportId,
    reference: source?.date ?? '',
    sourceCount: /bloque|riesgo/i.test(prompt) ? p.tasks.length : records.length,
  };
}
function reportScope(prompt: string, title: string) {
  return /actividad|tarea|frente/i.test(prompt) ||
    prompt.toLowerCase().includes(title.toLowerCase())
    ? 'task'
    : 'project';
}
function entryTask(site: Project, kind: Kind, prompt: string) {
  return ['consulta', 'fecha', 'aviso', 'informe', 'meta'].includes(kind) &&
    !/\bobra\b/i.test(prompt)
    ? site.tasks.indexOf(impactTask(site, prompt))
    : site.selected;
}
function replyDetails(p: Project, kind: Kind, prompt: string, body?: string) {
  if (kind === 'consulta') {
    const answer = asksSource.test(prompt)
      ? inspectionSources(p.threads, priorTurn(p)?.inspectionIds)
      : inspectionAnswer(
          p.threads,
          prompt,
          /\bobra\b/i.test(prompt) ? undefined : p.tasks[p.selected]?.activityId,
        );
    if (answer) return { ...answer, reference: '', sourceCount: 0 };
  }
  return standardReply(p, kind, prompt, body);
}
function standardReply(p: Project, kind: Kind, prompt: string, body?: string) {
  if (kind !== 'consulta' || !comparesPlan(prompt))
    return { body: body ?? draft(p, kind, prompt), ...citations(p, kind, prompt) };
  const day = today();
  const comparison = planAnswer(
    progressAt(/\bobra\b/i.test(prompt) ? p : { ...p, tasks: [p.tasks[p.selected]!] }, day),
    day,
  );
  return {
    body: comparison.body,
    sourceIds: comparison.sources.flatMap((r) => r.reportId ?? []),
    sourceId: comparison.sources[0]?.reportId,
    sourceCount: comparison.sources.length,
    reference: comparison.sources[0]?.date ?? '',
  };
}
function makeEntry(site: Project, kind: Kind, prompt: string, body?: string): Entry {
  const selected = entryTask(site, kind, prompt);
  if (kind === 'meta' && watchIntent(prompt)) return watchEntry(site, selected, prompt);
  const p = { ...site, selected };
  const t = p.tasks[p.selected]!;
  if (kind === 'informe' && prompt.trim())
    return {
      task: selected,
      kind,
      prompt,
      scope: reportScope(prompt, t.title),
      body: 'Revisar informe',
      status: 'review',
      periodReport: true,
      created: new Date().toISOString(),
      original: today(),
      date: today(),
      interval: 0,
      reference: '',
    };
  const item: Entry = {
    scope: /\bobra\b/i.test(prompt) ? 'project' : 'task',
    kind,
    prompt,
    ...replyDetails(p, kind, prompt, body),
    status: kind === 'consulta' ? 'done' : 'review',
    task: p.selected,
    created: new Date().toISOString(),
    original: t.due,
    ...(kind === 'aviso' ? reminder(prompt, today()) : { date: today(), interval: 0 }),
  };
  return item;
}
export function consultation(site: Project, prompt: string, member?: string): Entry {
  if (!/^[¿\s]*(?:s[oó]lo )?mi frente[?.\s]*$/i.test(prompt))
    return makeEntry(site, 'consulta', prompt);
  const tasks = site.tasks.filter((t, i) => (member ? t.owner === member : i === site.selected));
  const reports = site.reports.filter((r) => tasks.some((t) => sameTask(r, t)));
  const result = makeEntry(
    { ...site, reports },
    'consulta',
    member ? 'Avance de la obra' : 'Avance',
  );
  const title = member ? 'Actividades de ' + member : 'Actividad seleccionada';
  return {
    ...result,
    prompt,
    body: tasks.length
      ? title + '\n' + result.body
      : 'No tienes actividades asignadas en esta obra.',
  };
}
export function propose(state: Workspace, kind: Kind, prompt: string, body?: string) {
  const p = state.projects[state.active]!;
  const item =
    asksReview(prompt) && kind === 'consulta'
      ? {
          ...makeEntry(p, 'consulta', prompt, ''),
          ...checkpoint(begin(mobilePlan(p.tasks)), 'review'),
          scope: 'project' as const,
        }
      : kind === 'consulta' && body === undefined
        ? consultation(p, prompt)
        : makeEntry(p, kind, prompt, body);
  return update(state, { selected: item.task, history: [...entries(p), item] });
}
const allowed: Record<Status, Status[]> = {
  review: ['review', 'paused', 'canceled', 'confirmed'],
  paused: ['review', 'canceled'],
  confirmed: ['undone', 'done'],
  canceled: [],
  undone: [],
  done: [],
};
function canTransition(e: Entry, status: Status) {
  return !e.suspended && allowed[e.status].includes(status);
}
function allowedChange(p: Project, e: Entry, status: Status) {
  if (!canTransition(e, status)) return false;
  if (status === 'done') return ['meta', 'aviso', 'equipo'].includes(e.kind);
  if (!['confirmed', 'undone'].includes(status)) return true;
  if (!e.body.trim()) return false;
  if (e.kind === 'aviso') return isDate(e.date) && validTime(e.time);
  if (e.kind === 'fecha')
    return (
      isDate(e.body) && p.tasks[e.task]!.due === (status === 'confirmed' ? e.original : e.body)
    );
  return true;
}
function recurring(e: Entry, status: Status) {
  return e.kind === 'aviso' && status === 'done' && e.interval > 0;
}
export function transition(
  state: Workspace,
  index: number,
  status: Status,
  edit?: string | Partial<Pick<Entry, 'body' | 'interval' | 'date' | 'time' | 'timeZone'>>,
) {
  const p = state.projects[state.active]!;
  const history = [...entries(p)];
  const old = history[index];
  if (!old) return state;
  const patch = typeof edit === 'string' ? { body: edit } : edit;
  const e = { ...old, ...(old.status === 'review' ? patch : {}) };
  if (!allowedChange(p, e, status)) return state;
  let tasks = p.tasks;
  if (e.kind === 'fecha' && ['confirmed', 'undone'].includes(status)) {
    const result = dateProposal(tasks, e, status === 'undone');
    if (!result) return state;
    tasks = result.tasks;
    if (status === 'confirmed')
      e.dateChanges = result.changes.map(({ id, before, after }) => ({ id, before, after }));
  }
  if (recurring(e, status)) {
    history[index] = { ...e, date: nextDate(e.date, e.interval) };
  } else history[index] = { ...e, status };
  return update(state, { history, tasks });
}
const remember =
  /^(?:(?:dosp|por favor)[, ]+)*(?:recuerda que|memoriza|guarda en (?:tu |mi )?memoria|anota en (?:tu |mi )?memoria)\b[:, ]*/i;
export function changeMemory(state: Workspace, expected: Entry, value: string | null) {
  const history = [...entries(state.projects[state.active]!)];
  const index = history.findIndex((e) => e.created === expected.created && e.kind === 'memoria');
  const current = history[index];
  if (!current || current.status !== expected.status || current.body !== expected.body)
    return state;
  if (value !== null && (!value.trim() || current.status !== 'confirmed')) return state;
  history[index] = {
    ...current,
    body: value?.trim() ?? 'Nota borrada',
    prompt: '',
    status: value === null ? 'canceled' : 'confirmed',
  };
  return update(state, { history });
}
export function intent(value: string): Kind {
  if (remember.test(value.trim())) return 'memoria';
  if (watchIntent(value)) return 'meta';
  if (
    /recordatorio/i.test(value) &&
    /^(?:¿|qu[eé] |cu[aá]l|ver |mis |mostrar |lista |recordatorios\b)/i.test(value.trim())
  )
    return 'consulta';
  const options: [RegExp, Kind][] = [
    [/^reprogram|cambia la fecha/i, 'fecha'],
    [/recordar|recuérdame|recuerdame|recordatorio|avísame/i, 'aviso'],
    [/informe|prepara.*reporte/i, 'informe'],
    [/^meta|objetivo/i, 'meta'],
    [/visita/i, 'visita'],
    [/invita/i, 'equipo'],
  ];
  return options.find(([re]) => re.test(value))?.[1] ?? 'consulta';
}

export function toggleReminder(s: Workspace, expected: Entry) {
  const project = s.projects[s.active]!;
  const history = [...entries(project)];
  const index = history.findIndex((e) => e.created === expected.created && e.kind === 'aviso');
  const item = history[index];
  if (
    s.actor !== undefined ||
    !item ||
    item.status !== 'confirmed' ||
    item.suspended !== expected.suspended
  )
    return s;
  history[index] = { ...item, suspended: !item.suspended };
  return update(s, { history });
}
export function sharedNotices(p: Project) {
  return entries(p).filter((e) => e.kind === 'aviso' && e.status === 'confirmed');
}
export function agenda(project: Project, date = today(), guest = false) {
  return entries(project)
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => {
      if (guest && (entry.kind !== 'aviso' || entry.status !== 'confirmed')) return false;
      if (['review', 'paused'].includes(entry.status)) return true;
      if (entry.status !== 'confirmed') return false;
      if (entry.kind === 'aviso')
        return !entry.suspended && entry.date <= zoneDay(entry.timeZone, date);
      return ['meta', 'memoria', 'equipo'].includes(entry.kind);
    })
    .reverse();
}

export function upcoming(project: Project, day = today()) {
  return entries(project)
    .map((entry, index) => ({ entry, index }))
    .filter(
      ({ entry: e }) =>
        e.kind === 'aviso' &&
        e.status === 'confirmed' &&
        !e.suspended &&
        e.date > zoneDay(e.timeZone, day),
    )
    .sort((a, b) =>
      (a.entry.date + (a.entry.time || '24:00')).localeCompare(
        b.entry.date + (b.entry.time || '24:00'),
      ),
    );
}

function watchEntry(site: Project, task: number, prompt: string): Entry {
  const monitor = monitorFor(prompt);
  const title = site.tasks[task]!.title;
  return {
    kind: 'meta',
    monitor,
    body: monitor.rule,
    task,
    prompt,
    created: new Date().toISOString(),
    status: 'review',
    scope: prompt.toLowerCase().includes(title.toLowerCase()) ? 'task' : 'project',
    date: today(),
    interval: 0,
    original: '',
    reference: '',
  };
}
