export const templates = {
  Concreto: ['Cimbra y apuntalamiento', 'Acero y recubrimientos', 'Revenimiento y muestras'],
  Seguridad: ['Accesos y señalización', 'Equipo de protección', 'Resguardo de aberturas'],
  Acabados: ['Niveles y plomos', 'Juntas y sellos', 'Limpieza y entrega'],
};
export const outcomes = ['Cumple', 'Falla', 'No aplica'] as const;
export type Check = { index: number; result: (typeof outcomes)[number] };
type Inspection = { kind: string; checks?: string[]; events: { action: string; check?: Check }[] };
export function validChecks(t: Inspection) {
  if (t.checks === undefined) return true;
  return (
    t.kind === 'Inspección' &&
    Array.isArray(t.checks) &&
    t.checks.every((c) => typeof c === 'string' && !!c.trim())
  );
}
export function review(t: Inspection) {
  const points = validChecks(t) ? (t.checks ?? []) : [];
  const values = new Map<number, Check['result']>();
  let locked = false;
  for (const e of t.events) {
    if (e.action === 'Reabrir' || e.action === 'Reinspeccionar') {
      values.clear();
      locked = false;
    }
    if (e.action === 'Conforme' || e.action === 'No conforme') locked = true;
    if (!locked && e.action === 'Comentar' && e.check && outcomes.includes(e.check.result))
      values.set(e.check.index, e.check.result);
  }
  return points.map((label, index) => ({ label, index, result: values.get(index), locked }));
}
export function ready(t: Inspection) {
  const rows = review(t);
  return (
    !rows.length ||
    (rows.some((r) => r.result === 'Cumple') && rows.every((r) => r.result && r.result !== 'Falla'))
  );
}
export function inspect(t: Inspection, check: Check, author: string, reason: string) {
  const row = review(t)[check.index];
  if (!row || row.locked || row.result === check.result || !outcomes.includes(check.result)) return;
  if (check.result !== 'Cumple' && !reason.trim()) return;
  const note = [row.label, check.result, reason.trim()].filter(Boolean).join(' · ');
  return { action: 'Comentar' as const, date: new Date().toISOString(), check, author, note };
}

export function inspectionSummary(t: Inspection) {
  const points = review(t);
  if (!points.length) return '';
  return points.map((r) => r.label + ': ' + (r.result ?? 'Pendiente')).join(' · ');
}
export function checkList(value: string) {
  return [
    ...new Set(
      value
        .split('\n')
        .map((c) => c.trim())
        .filter(Boolean),
    ),
  ];
}

type RecordItem = Inspection & {
  id: string;
  taskId: string;
  owner: string;
  due?: string;
  events: { action: string; note: string; check?: Check }[];
};
function describe(t: RecordItem) {
  const last = t.events.findLast((e) => e.action !== 'Comentar')?.action;
  const label = last === 'Conforme' || last === 'No conforme' ? last : 'En revisión';
  const day = t.due
    ? new Date(t.due + 'T12:00:00Z').toLocaleDateString('es-MX', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : 'Sin fecha';
  const subject = t.events[0]?.note;
  return [subject + ' · ' + label + ' · ' + t.owner + ' · ' + day, inspectionSummary(t)]
    .filter(Boolean)
    .join('\n');
}
export function inspectionAnswer(items: RecordItem[] = [], query: string, task?: string) {
  if (
    !/inspecci[oó]n/i.test(query) ||
    /recordar|recu[eé]rda|propon|prop[oó]n|av[ií]sa/i.test(query)
  )
    return;
  const pending = /pendient|abiert/i.test(query);
  const rows = items.filter(
    (t) =>
      t.kind === 'Inspección' &&
      (!task || task === t.taskId) &&
      (!pending || t.events.findLast((e) => e.action !== 'Comentar')?.action !== 'Conforme'),
  );
  return {
    inspectionIds: rows.map((t) => t.id),
    body: rows.map(describe).join('\n\n') || 'Sin inspecciones para esta consulta.',
  };
}

export function inspectionLabel(kind: string, stage: string) {
  if (kind !== 'Inspección') return stage;
  return ['Abrir', 'Reabrir', 'Reinspeccionar'].includes(stage) ? 'En revisión' : stage;
}

type Cited = RecordItem & {
  events: { note: string; action: string; author: string; date: string }[];
};
function sourceLine(t: Cited) {
  const last = t.events[t.events.length - 1]!;
  const when = new Date(last.date).toLocaleString('es-MX', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  return [
    t.events[0]!.note,
    last.author,
    when,
    last.action === 'Abrir' ? 'Apertura' : last.note,
  ].join(' · ');
}
export function inspectionSources(items: Cited[] = [], ids?: string[]) {
  if (!ids) return;
  const byId = new Map(items.filter((t) => t.kind === 'Inspección').map((t) => [t.id, t]));
  const rows = ids.flatMap((id) => byId.get(id) ?? []);
  const absent = ids.length - rows.length;
  const detail = rows.map(sourceLine);
  if (absent) detail.push('Fuentes que ya no están disponibles: ' + absent);
  return {
    inspectionIds: rows.map((t) => t.id),
    body: detail.length
      ? ['Control · Última anotación por inspección', ...detail].join('\n\n')
      : 'La consulta anterior no encontró inspecciones.',
  };
}
