import { decisions } from '@/shared/continuity/coordination';
import type { SharedProject, Turn, Activity, FieldReport } from '@/shared/continuity/project';
import { measure, latest, measured } from '@/shared/continuity/display';
import { reviseDates } from './plan';
import { holds, impact } from '@/shared/continuity/workday';

function describe(p: SharedProject, task: Activity | undefined, query: string, last?: FieldReport) {
  const scope = task?.title ?? p.name;
  const tasks = task ? [task] : p.tasks;
  if (/responsable|cargo|programa|plan/i.test(query))
    return tasks
      .map((t) => t.title + ' · ' + (t.owner || 'Sin responsable') + ' · ' + (t.due || 'Sin fecha'))
      .join('\n');
  if (/bloque|riesgo/i.test(query))
    return (
      tasks
        .filter((t) => t.blocked)
        .map((t) => t.title)
        .join(', ') || 'Sin bloqueos en ' + scope
    );
  if (/recordatorio|alerta|pendiente/i.test(query))
    return (
      p.reminders
        ?.filter((r) => !r.done && (!task || r.taskId === task.id))
        .map((r) => r.date + ' · ' + r.body)
        .join('\n') || 'Sin recordatorios pendientes.'
    );
  return reportSummary(scope, last);
}
function reportSummary(scope: string, last?: FieldReport) {
  if (!last) return scope + ' · Sin reportes para esta consulta.';
  const title = scope === last.title ? scope : scope + ' · ' + last.title;
  return title + ' · ' + measure(last) + ' · ' + last.note;
}
function context(p: SharedProject, prompt: string, selected: string) {
  if (/\bobra\b/i.test(prompt)) return;
  const name = words(prompt);
  return (
    p.tasks
      .filter((t) => name.includes(words(t.title)))
      .sort((a, b) => b.title.length - a.title.length)[0] ?? p.tasks.find((t) => t.id === selected)
  );
}
function words(value: string) {
  return (
    ' ' +
    value
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim() +
    ' '
  );
}
function source(p: SharedProject, prompt: string, task?: Activity) {
  if (!/avance|reporte|resumen|evidencia|foto|estado/i.test(prompt)) return;
  const reports = task ? p.reports.filter((r) => r.taskId === task.id) : p.reports;
  const eligible = /avance/i.test(prompt) ? reports.filter(measured) : reports;
  return latest(
    /foto|evidencia/i.test(prompt) ? eligible.filter((r) => r.files.length > 0) : eligible,
  );
}
function plan(task: Activity | undefined, prompt: string, base: Turn): Turn {
  if (!task) return { ...base, body: 'Indica la actividad que quieres reprogramar.' };
  const date = prompt.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? task.due;
  return { ...base, kind: 'fecha', status: 'review', body: date, original: task.due };
}
export function respond(p: SharedProject, prompt: string, selected: string): Turn {
  const task = context(p, prompt, selected);
  if (/impacto|consecuencia|retrasar|incidencia/i.test(prompt)) return assess(p, prompt, task);
  const last = source(p, prompt, task);
  const turn: Turn = {
    created: new Date().toISOString(),
    kind: 'consulta',
    status: 'done',
    prompt,
    scope: task ? 'task' : 'project',
    taskId: task?.id ?? p.tasks[0]!.id,
    original: '',
    reportId: last?.id,
    body: decisions(p, prompt, task?.id) ?? describe(p, task, prompt, last),
  };
  if (/reprogram|cambia la fecha/i.test(prompt)) return plan(task, prompt, turn);
  return turn;
}
function assess(p: SharedProject, prompt: string, task?: Activity): Turn {
  const issue = latest(p.reports.filter((r) => holds(r) && (!task || task.id === r.taskId)));
  const subject = task ?? p.tasks.find((t) => t.id === issue?.taskId);
  return {
    created: new Date().toISOString(),
    prompt,
    kind: 'consulta',
    status: 'done',
    original: '',
    scope: subject ? 'task' : 'project',
    taskId: subject?.id ?? p.tasks[0]!.id,
    reportId: issue?.id,
    body: subject
      ? impact(p.tasks, subject, prompt)
      : 'Indica la actividad para calcular su impacto.',
  };
}
export function confirmDate(p: SharedProject, turn: Turn, date: string): SharedProject {
  const task = p.tasks.find((t) => t.id === turn.taskId);
  if (!task || task.due !== turn.original || turn.kind !== 'fecha' || turn.status !== 'review')
    return p;
  if (!validDate(date)) return p;
  let rows: Activity[];
  try {
    rows = reviseDates(p.tasks, { ...task, due: date });
  } catch {
    return p;
  }
  if (rows.find((t) => t.id === task.id)?.due !== date) return p;
  return {
    ...p,
    tasks: rows,
    turns: p.turns?.map((t) => (t === turn ? { ...t, body: date, status: 'confirmed' } : t)),
  };
}

function validDate(date: string) {
  return Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}
