export const rules = ['Bloqueos', 'Actividades vencidas', 'Sin responsable'] as const;
type Rule = (typeof rules)[number] | 'Elige una condición';
type Status = 'review' | 'paused' | 'confirmed' | 'canceled' | 'done' | 'undone';
export type Monitor = {
  rule: Rule;
  log: { status: Status; at: string; count: number; device: 'web' | 'mobile' }[];
};
type Subject = { blocked: boolean; due: string; owner?: string; done?: boolean };
export function watchIntent(text: string) {
  return /^(?:vigila|supervisa|monitorea|alerta si|av[ií]same (?:si|cuando)|not[ií]ficame (?:si|cuando))\b/i.test(
    text.trim(),
  );
}
export function monitorFor(text: string): Monitor {
  const options: Rule[] = [];
  if (
    /\bsin (?:un |una )?(?:responsables?|asignar|asignaci[oó]n)\b|\bno (?:hay|tiene[n]?) responsable/i.test(
      text,
    )
  )
    options.push(rules[2]);
  if (/\b(?:vencid[ao]s?|vencen?|atrasad[ao]s?|retrasad[ao]s?|retrasos?|atrasos?)\b/i.test(text))
    options.push(rules[1]);
  if (/\b(?:bloqueos?|bloquead[ao]s?|se bloquea[n]?|detenid[ao]s?)\b/i.test(text))
    options.push(rules[0]);
  const rule = options.length === 1 ? options[0]! : 'Elige una condición';
  return { rule, log: [] };
}
export function validMonitor(m?: Monitor) {
  if (m === undefined) return true;
  return (
    !!m &&
    (m.rule === 'Elige una condición' || rules.some((r) => r === m.rule)) &&
    Array.isArray(m.log) &&
    m.log.every(validEvent)
  );
}
function validEvent(e: Monitor['log'][number]) {
  return (
    !!e &&
    ['confirmed', 'paused', 'done', 'canceled'].includes(e.status) &&
    Number.isFinite(Date.parse(e.at)) &&
    Number.isInteger(e.count) &&
    e.count >= 0 &&
    ['web', 'mobile'].includes(e.device)
  );
}
export function flagged(t: Subject, rule: Rule, day: string) {
  if (t.done || rule === 'Elige una condición') return false;
  if (rule === 'Bloqueos') return t.blocked;
  if (rule === 'Sin responsable') return !t.owner?.trim();
  return !!t.due && t.due < day;
}
export const statusText: Record<Status, string> = {
  review: 'Por activar',
  paused: 'En pausa',
  confirmed: 'En seguimiento',
  done: 'Finalizado',
  canceled: 'Descartado',
  undone: 'Deshecho',
};
const options: Record<Status, Status[]> = {
  review: ['confirmed', 'canceled'],
  confirmed: ['paused', 'done'],
  paused: ['confirmed', 'done'],
  done: ['confirmed'],
  canceled: [],
  undone: [],
};
export function actions(status: Status) {
  return options[status].map((value) => ({ value, label: caption(value, status) }));
}
function caption(value: Status, current: Status) {
  if (value === 'confirmed')
    return current === 'review' ? 'Activar seguimiento' : 'Reanudar seguimiento';
  if (value === 'paused') return 'Pausar seguimiento';
  return value === 'done' ? 'Finalizar seguimiento' : 'Descartar propuesta';
}
export function record(
  m: Monitor,
  status: Status,
  count: number,
  device: 'web' | 'mobile',
): Monitor {
  return { ...m, log: [...m.log, { status, at: new Date().toISOString(), count, device }] };
}

export function ready(m: Monitor, status: string) {
  return m.rule !== 'Elige una condición' && ['review', 'confirmed'].includes(status);
}
