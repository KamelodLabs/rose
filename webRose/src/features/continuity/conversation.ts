import { inspectionAnswer, inspectionSources } from '@rose/plan-review/inspection';
import { asksDelay, comparesPlan, planAnswer } from '@rose/plan-review/progress';
import { progressAt } from '@/shared/continuity/calendar';
import { booking } from '@/shared/continuity/calendar';
import {
  resourceSummary,
  resourceScan,
  asksResources,
  asksReview,
  begin,
  checkpoint,
  program,
} from '@rose/plan-review';
import { monitorFor, watchIntent } from '@/shared/continuity/monitor';
import { reminderProposal } from './reminder';
import { zoneName } from '@/shared/continuity/zones';
import { asksShift, shiftText, shiftAnswer } from '@/shared/continuity/shift';
import { costAnswer } from '@/shared/continuity/ledger';
import { asksFiles } from './catalog';
import { decisions } from '@/shared/continuity/coordination';
import type { SharedProject, Turn, Activity, FieldReport } from '@/shared/continuity/project';
import {
  unitLabel,
  reviewState,
  displayDate,
  measure,
  latest,
  measured,
} from '@/shared/continuity/display';
import { reviseDates } from './plan';
import {
  holds,
  impact,
  asksIncidents,
  incidentRows,
  incidentSummary,
} from '@/shared/continuity/workday';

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
        ?.filter((r) => !r.done && !r.suspended && (!task || r.taskId === task.id))
        .sort((a, b) => (a.date + (a.time || '24:00')).localeCompare(b.date + (b.time || '24:00')))
        .map((r) =>
          [
            p.tasks.find((t) => t.id === r.taskId)?.title,
            displayDate(r.date),
            r.time,
            r.timeZone && zoneName(r.timeZone),
            r.body,
          ]
            .filter(Boolean)
            .join(' · '),
        )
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
const progress = /avance|progreso|c[oó]mo (?:vamos|va\b|avanza)/i;
const asksSource = /^(?:de donde (?:sale|viene)(?: eso)?|fuentes?|ver fuente)$/;
function isFollowUp(prompt: string) {
  return asksSource.test(words(prompt.normalize('NFD').replace(/\p{M}/gu, '')).trim());
}
function source(p: SharedProject, prompt: string, task?: Activity) {
  if (/recordatorio|alerta/i.test(prompt)) return;
  if (isFollowUp(prompt)) {
    const prior = p.turns?.findLast((t) => !task || t.scope === 'project' || t.taskId === task.id);
    return p.reports.find((r) => r.id === prior?.reportId);
  }
  if (!progress.test(prompt) && !/reporte|resumen|evidencia|foto|estado/i.test(prompt)) return;
  const reports = task ? p.reports.filter((r) => r.taskId === task.id) : p.reports;
  const eligible = progress.test(prompt) ? reports.filter(measured) : reports;
  return latest(
    /foto|evidencia/i.test(prompt) ? eligible.filter((r) => r.files.length > 0) : eligible,
  );
}
function plan(task: Activity | undefined, prompt: string, base: Turn): Turn {
  if (!task) return { ...base, body: 'Indica la actividad que quieres reprogramar.' };
  const date = prompt.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? task.due;
  return { ...base, kind: 'fecha', status: 'review', body: date, original: task.due };
}
function responseText(p: SharedProject, prompt: string, subject?: Activity, last?: FieldReport) {
  if (isFollowUp(prompt) && !last) return 'La respuesta anterior no tiene un reporte disponible.';
  return decisions(p, prompt, subject?.id) ?? describe(p, subject, prompt, last);
}
function detailLine(recent: FieldReport | undefined, multiple: boolean) {
  return recent && multiple ? '\nÚltimo registro · ' + recent.title + ' · ' + measure(recent) : '';
}
function breakdown(rows: FieldReport[]) {
  const groups = new Map<string, { label: string; value: number; unit: string }>();
  const ids: string[] = [];
  for (const r of rows) {
    const unit = unitLabel(r.unit.trim());
    const status = reviewState(r);
    const key = JSON.stringify([r.taskId, status, unit]);
    const value = Number(r.quantity.replace(',', '.'));
    if (!r.quantity.trim() || !Number.isFinite(value)) continue;
    const previous = groups.get(key);
    if (unit === '%' && previous) continue;
    const label = [r.title, status, unit === '%' ? 'Última lectura' : '']
      .filter(Boolean)
      .join(' · ');
    groups.set(key, { label, unit, value: value + (previous?.value ?? 0) });
    ids.push(r.id);
  }
  const body = Array.from(
    groups.values(),
    ({ label, value, unit }) =>
      label + ' · ' + value.toLocaleString('es-MX', { maximumFractionDigits: 8 }) + ' ' + unit,
  ).join('\n');
  const recent = rows.find((r) => r.id === ids[0]);
  const detail = detailLine(recent, ids.length > groups.size);
  return { body: body + detail, sourceIds: ids, reportId: ids[0] };
}
function comparison(p: SharedProject, base: Turn, task?: Activity): Turn {
  const day = new Date().toLocaleDateString('sv-SE');
  const { body, sources } = planAnswer(progressAt(task ? { ...p, tasks: [task] } : p, day), day);
  return { ...base, body, sourceIds: sources.map((r) => r.id), reportId: sources[0]?.id };
}
function followUp(p: SharedProject, base: Turn, task?: Activity): Turn {
  const prior = p.turns?.findLast((t) => !task || t.scope === 'project' || t.taskId === task.id);
  if (!prior?.sourceIds?.length) return base;
  const byId = new Map(p.reports.map((r) => [r.id, r]));
  const rows = prior.sourceIds.flatMap((id) => byId.get(id) ?? []);
  if (!rows.length) return base;
  return { ...base, taskId: prior.taskId, scope: prior.scope, ...breakdown(rows) };
}
function analysis(p: SharedProject, base: Turn, task?: Activity): Turn {
  if (comparesPlan(base.prompt)) return comparison(p, base, task);
  if (isFollowUp(base.prompt)) return followUp(p, base, task);
  if (
    !progress.test(base.prompt) ||
    /últim|ultim|foto|evidencia|recordatorio|alerta/i.test(base.prompt)
  )
    return base;
  const rows = p.reports
    .filter((r) => (!task || r.taskId === task.id) && measured(r))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const totals = breakdown(rows);
  return totals.body ? { ...base, ...totals } : base;
}
function financialTurn(p: SharedProject, prompt: string, task?: Activity): Turn | undefined {
  const costs = costAnswer(p, prompt, task?.id);
  if (costs)
    return {
      created: new Date().toISOString(),
      kind: 'consulta',
      status: 'done',
      prompt,
      scope: task ? 'task' : 'project',
      taskId: task?.id ?? p.tasks[0]!.id,
      original: '',
      body: costs,
    };
}
function citedInspections(p: SharedProject, task?: Activity) {
  const prior = p.turns?.findLast((t) => !task || t.scope === 'project' || t.taskId === task.id);
  return inspectionSources(p.threads, prior?.inspectionIds);
}
function consultation(p: SharedProject, prompt: string, task?: Activity): Turn {
  const inspection = isFollowUp(prompt)
    ? citedInspections(p, task)
    : inspectionAnswer(p.threads, prompt, task?.id);
  if (inspection)
    return {
      created: new Date().toISOString(),
      prompt,
      kind: 'consulta',
      status: 'done',
      original: '',
      scope: task ? 'task' : 'project',
      taskId: task?.id ?? p.tasks[0]!.id,
      ...inspection,
    };
  return standardConsultation(p, prompt, task);
}
function standardConsultation(p: SharedProject, prompt: string, task?: Activity): Turn {
  const financial = financialTurn(p, prompt, task);
  if (financial) return financial;
  const last = source(p, prompt, task);
  const cited = isFollowUp(prompt);
  const subject = cited && last ? p.tasks.find((t) => t.id === last.taskId) : task;
  return analysis(
    p,
    {
      created: new Date().toISOString(),
      kind: 'consulta',
      status: 'done',
      prompt,
      scope: subject ? 'task' : 'project',
      taskId: subject?.id ?? p.tasks[0]!.id,
      original: '',
      reportId: last?.id,
      body: responseText(p, prompt, subject, last),
    },
    task,
  );
}
function front(p: SharedProject, prompt: string, selected: string, member?: string): Turn {
  const tasks = p.tasks.filter((t) => (member ? t.owner === member : t.id === selected));
  const ids = new Set(tasks.map((t) => t.id));
  const result = consultation(
    { ...p, reports: p.reports.filter((r) => ids.has(r.taskId)) },
    'Avance de la obra',
    member ? undefined : tasks[0],
  );
  if (!tasks.length)
    return {
      ...result,
      prompt,
      body: member
        ? 'No tienes actividades asignadas en esta obra.'
        : 'Selecciona una actividad o un perfil del equipo para consultar tu frente.',
    };
  return {
    ...result,
    prompt,
    body: (member ? 'Actividades de ' + member : 'Actividad seleccionada') + '\n' + result.body,
  };
}
export function respond(p: SharedProject, prompt: string, selected: string, member?: string): Turn {
  if (/^(?:solo |sólo )?mi frente$/.test(words(prompt).trim()))
    return front(p, prompt, selected, member);
  const task = context(p, prompt, selected);
  const proposal = prepare(p, prompt, task);
  if (proposal) return proposal;
  if (
    /^(?:por favor[, ]+)?(?:prepara|genera|arma|crea|haz|redacta)\w*\b.*\b(?:informe|reporte)\b/i.test(
      prompt.trim(),
    )
  )
    return reportRequest(p, prompt, task);
  if (asksFiles(prompt)) {
    const turn = consultation(p, '', task);
    return { ...turn, prompt, body: 'Archivos · ' + (task?.title ?? p.name) };
  }
  if (asksIncidents(prompt)) return incidents(p, prompt, task);
  if (asksDelay(prompt)) return assess(p, prompt, task);
  if (asksShift(prompt)) return shiftResponse(p, prompt, task);
  return basicAnswer(p, prompt, task);
}
function basicAnswer(p: SharedProject, prompt: string, task?: Activity) {
  const turn = consultation(p, prompt, task);
  return /reprogram|cambia la fecha/i.test(prompt) ? plan(task, prompt, turn) : turn;
}
function incidents(p: SharedProject, prompt: string, task?: Activity): Turn {
  const rows = incidentRows(p.reports.filter((r) => !task || task.id === r.taskId));
  return {
    created: new Date().toISOString(),
    prompt,
    kind: 'consulta',
    status: 'done',
    original: '',
    scope: task ? 'task' : 'project',
    taskId: task?.id ?? p.tasks[0]!.id,
    reportId: rows[0]?.id,
    body: incidentSummary(p, rows),
  };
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
export function confirmDate(p: SharedProject, turn: Turn, date: string) {
  return previewDate(p, turn, date).proposal;
}
export function previewDate(p: SharedProject, turn: Turn, date: string) {
  try {
    return {
      proposal: applyDate(p, turn, date),
      reason: 'Revisa el calendario y las dependencias del programa.',
    };
  } catch (error) {
    return { proposal: p, reason: error instanceof Error ? error.message : 'Fecha no válida.' };
  }
}
function applyDate(p: SharedProject, turn: Turn, date: string): SharedProject {
  const task = p.tasks.find((t) => t.id === turn.taskId);
  if (!task || task.due !== turn.original || !reviewable(turn, date)) return p;

  const rows = reviseDates(p.tasks, { ...task, due: date });
  if (rows.find((t) => t.id === task.id)?.due !== date) return p;
  const dateChanges = rows.flatMap((row, i) =>
    row.due === p.tasks[i]!.due ? [] : [{ id: row.id, before: p.tasks[i]!.due, after: row.due }],
  );
  if (!dateChanges.length) return p;
  return {
    ...p,
    tasks: rows,
    turns: p.turns?.map((t) =>
      t === turn ? { ...t, body: date, status: 'confirmed', dateChanges } : t,
    ),
  };
}

function reviewable(turn: Turn, date: string) {
  return (
    turn.kind === 'fecha' && turn.status === 'review' && date !== turn.original && validDate(date)
  );
}
function validDate(date: string) {
  return Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}

export function undoDate(p: SharedProject, turn: Turn): SharedProject {
  if (
    turn.status !== 'confirmed' ||
    turn.kind !== 'fecha' ||
    !turn.dateChanges?.length ||
    !p.turns?.includes(turn)
  )
    return p;
  const changes = new Map(turn.dateChanges.map((c) => [c.id, c]));
  const current = new Map(p.tasks.map((t) => [t.id, t.due]));
  if (turn.dateChanges.some((c) => current.get(c.id) !== c.after)) return p;
  const tasks = p.tasks.map((t) => {
    const c = changes.get(t.id);
    return c ? { ...t, due: c.before } : t;
  });
  try {
    const valid = reviseDates(tasks, tasks[0]!);
    if (valid.some((t, i) => t.due !== tasks[i]!.due)) return p;
  } catch {
    return p;
  }
  return { ...p, tasks, turns: p.turns.map((t) => (t === turn ? { ...t, status: 'undone' } : t)) };
}

function shiftResponse(p: SharedProject, prompt: string, task?: Activity): Turn {
  const row = latest(
    p.reports.filter((r) => (!task || task.id === r.taskId) && shiftText(r.shiftLog)),
  );
  return {
    created: new Date().toISOString(),
    prompt,
    kind: 'consulta',
    status: 'done',
    original: '',
    scope: task ? 'task' : 'project',
    taskId: task?.id ?? p.tasks[0]!.id,
    reportId: row?.id,
    body: shiftAnswer(row),
  };
}

function reportRequest(p: SharedProject, prompt: string, task?: Activity): Turn {
  return {
    kind: 'informe',
    status: 'review',
    prompt,
    scope: task ? 'task' : 'project',
    taskId: task?.id ?? p.tasks[0]!.id,
    body: 'Revisar informe',
    created: new Date().toISOString(),
    original: new Date().toLocaleDateString('sv-SE'),
  };
}

function resourceTurn(p: SharedProject, prompt: string, task?: Activity): Turn {
  return {
    kind: 'consulta',
    prompt,
    body: 'Al consultar · ' + resourceSummary(resourceScan(p.tasks.map(booking), task?.id)),
    created: new Date().toISOString(),
    original: '',
    scope: task ? 'task' : 'project',
    taskId: task?.id ?? p.tasks[0]!.id,
    status: 'done',
  };
}
function prepare(p: SharedProject, prompt: string, task?: Activity): Turn | undefined {
  if (asksResources(prompt)) return resourceTurn(p, prompt, task);
  if (asksReview(prompt))
    return {
      kind: 'consulta',
      created: new Date().toISOString(),
      prompt,
      scope: 'project',
      taskId: p.tasks[0]!.id,
      original: '',
      ...checkpoint(begin(program(p.tasks)), 'review'),
    };
  if (!watchIntent(prompt)) return reminderProposal(p, prompt, task);
  const monitor = monitorFor(prompt);
  return {
    kind: 'meta',
    monitor,
    status: 'review',
    created: new Date().toISOString(),
    body: monitor.rule,
    taskId: task?.id ?? p.tasks[0]!.id,
    prompt,
    scope: task ? 'task' : 'project',
    original: '',
  };
}
