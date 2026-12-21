import { shiftText } from './shift';
import { delayAtEnd, earliest } from './planning';
import type { Project as Site, Task, Report as RecordRow, Workspace } from './model';
const taskId = (t: Task) => t.activityId ?? t.title;
const activityId = (r: RecordRow) => r.activityId ?? r.title;
const recordId = (r: RecordRow) => r.reportId ?? r.date;
const newId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
export function profile(s: Workspace): Who {
  if (s.actor === undefined) return { author: 'Campo', authorId: 'personal-mobile' };
  const p = s.projects[s.active]!;
  const author = p.history?.[s.actor]?.body ?? 'Sin perfil';
  const m = p.members?.find((m) => m.name === author);
  return {
    author,
    authorId: m?.id ?? 'legacy:' + author,
    role: m?.role === s.role ? s.role : 'reader',
  };
}
export type Step = 'Revisar' | 'Atender' | 'Verificar' | 'Cerrar' | 'Reabrir';
export function issueStatus(step?: Step) {
  if (!step) return 'Registrada';
  return {
    Revisar: 'Asignada',
    Atender: 'En verificación',
    Verificar: 'Verificada',
    Cerrar: 'Cerrada',
    Reabrir: 'Reabierta',
  }[step];
}
type Priority = 'Alta' | 'Media' | 'Baja';
type Who = { author: string; authorId: string; role?: 'field' | 'reader' | 'reviewer' };
type Decision = Who & {
  evidenceId?: string;
  reason: string;
  owner?: string;
  due?: string;
  priority?: Priority;
};
export type Issue = { blocks: boolean; events: (Decision & { step: Step; date: string })[] };
export type Digest = {
  summary?: string;
  focusTask?: string;
  request?: string;

  correction?: { source: string; version: number; author: string; authorId: string; note: string };
  id: string;
  version: number;
  from: string;
  to: string;
  created: string;
  lines: { source: string; title: string; text: string; date: string }[];
  decision?: Decision & { status: 'Aprobado' | 'Devuelto'; date: string };
};
const last = (r: RecordRow) => r.issue?.events.at(-1);
export const open = (r: RecordRow) => r.mode === 'Incidencia' && last(r)?.step !== 'Cerrar';
export const holds = (r: RecordRow) => open(r) && (r.issue?.blocks ?? r.blocked);
export function steps(r: RecordRow, who: Who): Step[] {
  if (who.role === 'reader' || r.mode !== 'Incidencia') return [];
  if (!open(r)) return who.role === 'field' ? [] : ['Reabrir'];
  const event = last(r);
  if (event?.step === 'Revisar')
    return who.role === 'field' && event.owner !== who.author ? [] : ['Atender'];
  return reviewSteps(event?.step, who, r);
}
function reviewSteps(prior: Step | undefined, who: Who, r: RecordRow): Step[] {
  if (who.role === 'field' || who.authorId === r.authorId) return [];
  if (prior === 'Atender')
    return who.authorId === last(r)?.authorId && who.role === 'reviewer' ? [] : ['Verificar'];
  return prior === 'Verificar' ? ['Cerrar'] : ['Revisar'];
}
function entry(r: RecordRow, step: Step, d: Decision) {
  if (!d.reason.trim() || !steps(r, d).includes(step)) return;
  if (
    step === 'Revisar' &&
    (!d.owner?.trim() || !d.due || !d.priority || !Number.isFinite(Date.parse(d.due)))
  )
    return;
  const issue = r.issue ?? { blocks: r.blocked, events: [] };
  const event = { ...d, step, date: new Date().toISOString() };
  return { ...r, issue: { ...issue, events: [...issue.events, event] } };
}
export function proofOptions(p: Site, current: RecordRow) {
  return p.reports.filter(
    (r) =>
      recordId(r) !== recordId(current) &&
      activityId(r) === activityId(current) &&
      r.files.length > 0,
  );
}
export function advance(p: Site, id: string, step: Step, d: Decision): Site {
  const current = p.reports.find((r) => recordId(r) === id);
  if (!current) return p;
  if (
    d.evidenceId !== undefined &&
    (step !== 'Atender' || !proofOptions(p, current).some((r) => recordId(r) === d.evidenceId))
  )
    return p;
  const next = entry(current, step, d);
  if (!next) return p;
  const reports = p.reports.map((r) => (r === current ? next : r));
  if (!next.issue.blocks) return { ...p, reports };
  const task = activityId(current);
  const blocked = reports.some((r) => activityId(r) === task && holds(r));
  return { ...p, reports, tasks: p.tasks.map((t) => (taskId(t) === task ? { ...t, blocked } : t)) };
}
export function narrative(p: Site, lines: Digest['lines']) {
  const ids = new Set(lines.map((l) => l.source));
  const rows = p.reports.filter((r) => ids.has(recordId(r)));
  const grouped = new Map<string, number>();
  for (const r of rows) {
    const label =
      r.mode === 'Incidencia'
        ? open(r)
          ? 'Incidencias abiertas'
          : 'Incidencias cerradas'
        : (r.reviews?.[0]?.status ?? 'Pendiente de revisión');
    grouped.set(label, (grouped.get(label) ?? 0) + 1);
  }
  const count = new Set(rows.map(activityId)).size;
  return [
    rows.length +
      (rows.length === 1 ? ' registro en ' : ' registros en ') +
      count +
      (count === 1 ? ' actividad.' : ' actividades.'),
    ...[...grouped].map(([label, n]) => label + ' · ' + n),
  ].join('\n');
}
export function previewLines(
  p: Site,
  from: string,
  to: string,
  focusTask?: string,
): Digest['lines'] {
  if (!from || !to || from > to) return [];
  const rows = p.reports.filter(
    (r) =>
      (!focusTask || activityId(r) === focusTask) &&
      r.date.slice(0, 10) >= from &&
      r.date.slice(0, 10) <= to,
  );
  if (!rows.length) return [];
  const names = new Map(p.tasks.map((t) => [taskId(t), t.title]));
  return rows
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => {
      const title = names.get(activityId(r)) ?? r.title;
      const state =
        r.mode === 'Incidencia'
          ? issueStatus(last(r)?.step)
          : (r.reviews?.[0]?.status ?? 'Pendiente');
      return {
        source: recordId(r),
        date: r.date,
        title,
        text: [
          r.quantity + ' ' + r.unit,
          r.note,
          shiftText(r.shiftLog),
          r.authorName,
          state,
          last(r)?.reason,
        ]
          .filter(Boolean)
          .join(' · '),
      };
    });
}
type Preview = Pick<Digest, 'lines' | 'summary' | 'request' | 'focusTask'>;
function details(preview?: Preview) {
  return {
    focusTask: preview?.focusTask,
    summary: preview?.summary?.trim() || undefined,
    request: preview?.request,
  };
}
function outdated(preview: Preview | undefined, lines: Digest['lines']) {
  return !lines.length || (preview && JSON.stringify(preview.lines) !== JSON.stringify(lines));
}
export function period(
  p: Site,
  from: string,
  to: string,
  preview?: Pick<Digest, 'lines' | 'summary' | 'request' | 'focusTask'>,
): Site {
  if (preview?.request && p.digests?.some((d) => d.request === preview.request)) return p;
  const lines = previewLines(p, from, to, preview?.focusTask);
  if (outdated(preview, lines)) return p;
  const digests = p.digests ?? [];
  const version = digests.filter((d) => d.from === from && d.to === to).length + 1;
  const digest = {
    ...details(preview),
    id: newId(),
    version,
    from,
    to,
    created: new Date().toISOString(),
    lines,
  };
  return { ...p, digests: [digest, ...digests] };
}
export function revisable(p: Site, d: Digest) {
  return (
    d.decision?.status === 'Devuelto' &&
    !p.digests?.some(
      (other) => other.from === d.from && other.to === d.to && other.version > d.version,
    )
  );
}
export function correctPeriod(p: Site, id: string, d: Decision): Site {
  const source = p.digests?.find((row) => row.id === id);
  if (
    !source ||
    !revisable(p, source) ||
    !d.reason.trim() ||
    d.role === 'reader' ||
    d.role === 'field'
  )
    return p;
  const next = period(p, source.from, source.to, {
    summary: source.summary,
    focusTask: source.focusTask,
    lines: previewLines(p, source.from, source.to, source.focusTask),
  });
  if (next === p) return p;
  const [updated, ...older] = next.digests!;
  const correction = {
    source: id,
    version: source.version,
    author: d.author,
    authorId: d.authorId,
    note: d.reason.trim(),
  };
  return { ...next, digests: [{ ...updated!, summary: source.summary, correction }, ...older] };
}
export function reviewPeriod(
  p: Site,
  id: string,
  status: 'Aprobado' | 'Devuelto',
  d: Decision,
): Site {
  const digest = p.digests?.find((row) => row.id === id);
  if (!digest || digest.decision || !d.reason.trim() || d.role === 'field' || d.role === 'reader')
    return p;
  const decision = { ...d, status, date: new Date().toISOString() };
  return { ...p, digests: p.digests!.map((row) => (row === digest ? { ...row, decision } : row)) };
}

const day = (a: Task) => Date.parse(a.due) / 86400000;
function slack(tasks: Task[], source: Task) {
  const finish = Math.max(...tasks.filter((t) => t.due).map(day));
  const visiting = new Set<Task>();
  const margins = new Map<Task, number>();
  function visit(t: Task): number {
    if (visiting.has(t)) return NaN;
    if (margins.has(t)) return margins.get(t)!;
    visiting.add(t);
    let result = finish - day(t);
    for (const next of tasks.filter((n) => n.after?.includes(taskId(t)))) {
      if (!t.due) return NaN;
      const gap = day(next) - Date.parse(earliest(next, taskId(t), t.due)) / 86400000;
      result = Math.min(result, gap + visit(next));
    }
    visiting.delete(t);
    margins.set(t, result);
    return result;
  }
  const free = visit(source);
  return { free, affected: [...margins.keys()].filter((t) => t !== source) };
}
function delayDays(query: string) {
  const words = [
    'cero',
    'un',
    'dos',
    'tres',
    'cuatro',
    'cinco',
    'seis',
    'siete',
    'ocho',
    'nueve',
    'diez',
  ];
  const amount = query.toLowerCase().match(/\b(\d+|[a-z]+)\s*d[ií]as?\b/)?.[1];
  if (!amount) return /retras|seman|meses|horas/i.test(query) ? null : 1;
  const days = /^\d+$/.test(amount) ? Number(amount) : words.indexOf(amount);
  return days >= 0 && days <= 999 ? days : null;
}
export function impact(tasks: Task[], source: Task, query: string) {
  const { free, affected } = slack(tasks, source);
  if (!Number.isFinite(free) || free < 0)
    return source.title + ' · No puedo calcular la holgura. Revisa fechas y dependencias.';
  const delay = delayDays(query);
  if (delay === null)
    return source.title + ' · Indica el retraso en días naturales, por ejemplo «3 días».';
  const slip = delayAtEnd(tasks, source, delay);
  const downstream = affected.length
    ? 'Sucesoras: ' + affected.map((a) => a.title).join(', ') + '.'
    : 'Sin sucesoras vinculadas.';
  return (
    source.title +
    ' · ' +
    downstream +
    ' Holgura: ' +
    free +
    ' d. Si se retrasa ' +
    delay +
    ' d, el fin previsto se desplazaría ' +
    slip +
    (slip === 1 ? ' día.' : ' días.') +
    ' Escenario en días naturales con el calendario de cada actividad, no una fecha confirmada.'
  );
}

export function asksIncidents(query: string) {
  return /incidencia/i.test(query) && !/impacto|consecuencia|retras[ao]/i.test(query);
}
export function incidentRows(rows: RecordRow[]) {
  return rows
    .filter((r) => r.mode === 'Incidencia')
    .sort(
      (a, b) =>
        Number(holds(b)) - Number(holds(a)) ||
        Number(open(b)) - Number(open(a)) ||
        Date.parse(last(b)?.date ?? b.date) - Date.parse(last(a)?.date ?? a.date),
    );
}
export function incidentSummary(p: Site, rows: RecordRow[]) {
  if (!rows.length) return 'Sin incidencias registradas en este alcance.';
  return rows
    .map((r) => {
      const event = last(r);
      const task = p.tasks.find((t) => taskId(t) === activityId(r));
      return [
        task?.title ?? r.title,
        r.note,
        issueStatus(event?.step),
        event?.author,
        event?.reason,
        proofState(p, r),
      ]
        .filter(Boolean)
        .join(' · ');
    })
    .join('\n');
}
function proofState(p: Site, r: RecordRow) {
  const events = r.issue?.events ?? [];
  const lastSubmission = events.findLastIndex((e) => e.step === 'Atender' || e.step === 'Reabrir');
  const id = events[lastSubmission]?.evidenceId;
  if (!id) return '';
  const proof = p.reports.find((row) => recordId(row) === id && activityId(row) === activityId(r));
  if (!proof) return 'Evidencia no disponible';
  return 'Revisión de evidencia: ' + (proof.reviews?.[0]?.status ?? 'Pendiente');
}
