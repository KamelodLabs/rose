import { issueCode } from '@/shared/lib/record-labels';
import type { Thread } from './thread';
import type { RecordEntry, Workspace } from './journal';
import { answer } from './answer';

export type Context = { work: Workspace; entries: RecordEntry[]; thread: Thread };
export type Kind =
  | 'report'
  | 'schedule'
  | 'reminder'
  | 'risk'
  | 'alert'
  | 'answer'
  | 'safety'
  | 'connector'
  | 'tasks'
  | 'memory'
  | 'comparison';
export type Goal = {
  id: string;
  prompt: string;
  kind: Kind;
  body: string;
  at: string;
  stage: 'review' | 'approved' | 'cancelled' | 'done';
  due: string;
  weekly: boolean;
  delivered?: string;
  confirmedAt?: string;
  closed?: boolean;
  link?: { href: string; label: string };
  files?: { name: string; kind: 'image' | 'file' }[];
};

const pad = (n: number) => String(n).padStart(2, '0');
export function localMinute(date: Date) {
  return (
    date.getFullYear() +
    '-' +
    pad(date.getMonth() + 1) +
    '-' +
    pad(date.getDate()) +
    'T' +
    pad(date.getHours()) +
    ':' +
    pad(date.getMinutes())
  );
}
const simplify = (prompt: string) => prompt.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const weekdays = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

function clock(q: string) {
  const match = q.match(/(?:a las?|alas?|\ba)\s*(\d{1,2})(?::(\d\d))?/);
  const hour = Number(match?.[1] ?? 9);
  const pm = /tarde|noche|p\.?m\b/.test(q);
  return [pm && hour < 12 ? hour + 12 : hour, Number(match?.[2] ?? 0)] as const;
}
export function dueAt(prompt: string, now: Date) {
  const q = simplify(prompt);
  const date = new Date(now);
  const [hour, minute] = clock(q);
  const weekday = weekdays.findIndex((day) => q.includes(day));
  const ahead =
    weekday >= 0
      ? (7 + weekday - now.getDay()) % 7
      : Number((q.includes('manana') && !q.includes('de la manana')) || q.includes('manana a'));
  date.setDate(date.getDate() + ahead);
  date.setHours(hour, minute, 0, 0);
  if (date <= now) date.setDate(date.getDate() + (weekday >= 0 ? 7 : 1));
  return localMinute(date);
}
export function buildReport(work: Workspace, entries: RecordEntry[], now: Date) {
  const since = new Date(now);
  since.setDate(now.getDate() - 6);
  since.setHours(0, 0, 0, 0);
  const week = entries.filter((r) => new Date(r.at) >= since && new Date(r.at) <= now);
  const incidents = work.issues.filter((i) => i.status !== 'closed');
  return [
    work.name + ' · ' + since.toLocaleDateString('es-MX') + ' — ' + now.toLocaleDateString('es-MX'),
    'REGISTROS DE LA SEMANA',
    ...week.map(
      (r) => r.title + ' · ' + (r.type === 'campo' ? r.progress + '%' : r.level) + ' — ' + r.body,
    ),
    ...(week.length ? [] : ['Sin registros locales en este periodo.']),
    'INCIDENCIAS SIN CERRAR AL CORTE',
    ...incidents.map(
      (i) =>
        issueCode(i.number) +
        ' · ' +
        i.title +
        ' / ' +
        i.place +
        ' · ' +
        (i.assignee ?? 'Sin asignar'),
    ),
    ...(incidents.length ? [] : ['Sin incidencias abiertas.']),
    'PROGRAMA VIGENTE · ' + work.activities.length + ' partidas',
    ...work.activities.filter((a) => a.underWay).map((a) => a.name + ' · ' + a.program),
  ].join('\n');
}

const intents: [RegExp, Kind][] = [
  [/retirar.*cimbra|descimbr|segur[oa].*estructura|autoriza|resistencia del concreto/, 'safety'],
  [
    /todos los|cada (semana|viernes)|recuerdame|recordatorio|avisame|programa (un|el) (resumen|reporte)/,
    'reminder',
  ],
  [/preferencia|ten en cuenta|recuerda que/, 'memory'],
  [/compara|cambio.*version|revision anterior/, 'comparison'],
  [
    /informe|reporte semanal|resumen ejecutivo|genera.*reporte|prepara.*reporte|bitacora organizada/,
    'report',
  ],
  [/crea.*alerta|registr.*alerta|avisa al/, 'alert'],
  [/retras|riesgo|bloque|contratista|critica|demora/, 'risk'],
  [/prepara.*tarea|asigna|pendientes de la semana/, 'tasks'],

  [/conector|integra|drive|mcp|enviar.*correo/, 'connector'],
  [/gantt|cronograma|curva s|calendario|actividades de|programa de obra/, 'schedule'],
];
function classify(q: string, prior?: Goal): Kind {
  const match = intents.find(([test]) => test.test(q));
  if (match) return match[1];
  if (prior && /^(hazlo|repite|actualiza|mas breve|solo |ahora |y (si|las|los|de))/.test(q))
    return prior.kind;
  return 'answer';
}
function content(kind: Kind, prompt: string, ctx: Context, now: Date) {
  const { work, entries } = ctx;

  const plan = work.activities.filter((a) => a.underWay || a.critical);
  const choices: Record<Kind, () => string> = {
    report: () => buildReport(work, entries, now),
    safety: () =>
      'Esta decisión requiere revisión y autorización del responsable técnico. Puedo organizar evidencia, no certificar condiciones de seguridad.',
    tasks: () =>
      plan.map((a) => a.name + ' — revisar en campo').join('\n') ||
      'Revisar prioridades de ' + work.name,
    risk: () =>
      'Señales para revisar, no atrasos confirmados: actividades marcadas como críticas e incidencias sin cerrar.',
    alert: () => prompt,
    memory: () => prompt.replace(/^recuerda que\s*/i, ''),
    reminder: () => prompt.replace(/^recuérdame\s*/i, ''),
    connector: () => 'Vista previa local · No se transmitirá información.',
    comparison: () => 'Cambios entre las dos revisiones consultadas del programa principal.',
    schedule: () => 'Duración prevista por actividad, en días desde el inicio del programa.',
    answer: () =>
      answer(prompt, work, entries)?.text ??
      'Puedo consultar el programa, preparar un informe o registrar un recordatorio.',
  };
  return choices[kind]();
}
const actionable: Kind[] = ['report', 'tasks', 'alert', 'reminder', 'memory', 'connector'];
export function createGoal(prompt: string, ctx: Context, now = new Date()): Goal {
  const q = simplify(prompt);
  const kind = classify(q, ctx.thread.goals.at(-1));
  const body = content(kind, prompt, ctx, now);
  const short = ctx.thread.brief || /breve|conciso/i.test(ctx.thread.memory) || q.includes('breve');
  return {
    id: crypto.randomUUID(),
    at: now.toISOString(),
    prompt,
    kind,
    body: short && kind === 'report' ? body.split('\n').slice(0, 7).join('\n') : body,
    stage: actionable.includes(kind) ? 'review' : 'done',
    due: dueAt(prompt, now),
    weekly: /todos los|cada semana|cada viernes/.test(q),
    link: kind === 'answer' ? answer(prompt, ctx.work, ctx.entries)?.link : undefined,
  };
}
