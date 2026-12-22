import type { Activity } from '@/shared/continuity/project';
import { displayDate } from '@/shared/continuity/display';

type Line = { code: string; title: string; from: string; due: string; milestone: boolean };
type Edge = { prior: string; next: string; supported: boolean };
type Source = { name: string; lines: Line[]; edges: Edge[] };
type Lookup = Record<string, string>;
const children = (node: Element, tag: string) =>
  Array.from(node.children).filter((c) => c.localName === tag);
const field = (node: Element, tag: string) => children(node, tag)[0]?.textContent?.trim() ?? '';
function projectXml(root: Element): Source {
  const lines: Line[] = [],
    edges: Edge[] = [];
  const list = children(root, 'Tasks')[0];
  if (!list) throw Error('El XML de Project no contiene tareas.');
  for (const task of children(list, 'Task')) {
    const code = field(task, 'UID');
    if (code === '0' || field(task, 'Summary') === '1' || field(task, 'IsNull') === '1') continue;
    lines.push({
      code,
      title: field(task, 'Name'),
      from: field(task, 'Start'),
      due: field(task, 'Finish'),
      milestone: field(task, 'Milestone') === '1',
    });
    for (const link of children(task, 'PredecessorLink')) {
      edges.push({
        prior: field(link, 'PredecessorUID'),
        next: code,
        supported:
          field(link, 'Type') === '1' &&
          !Number(field(link, 'CrossProject')) &&
          Number(field(link, 'LinkLag')) === 0,
      });
    }
  }
  return { lines, edges, name: 'Microsoft Project XML · Inicio y fin' };
}
function primaveraXml(root: Element): Source {
  const projects = children(root, 'Project');
  if (projects.length !== 1) throw Error('Exporta un único proyecto de Primavera por archivo.');
  const p = projects[0]!;
  const lines = children(p, 'Activity').map((t) => ({
    code: field(t, 'ObjectId'),
    title: field(t, 'Name'),
    from: field(t, 'PlannedStartDate'),
    due: field(t, 'PlannedFinishDate'),
    milestone: field(t, 'Type').endsWith('Milestone'),
  }));
  const edges = children(p, 'Relationship').map((t) => ({
    prior: field(t, 'PredecessorActivityObjectId'),
    next: field(t, 'SuccessorActivityObjectId'),
    supported: field(t, 'Type') === 'Finish to Start' && Number(field(t, 'Lag')) === 0,
  }));
  return { lines, edges, name: 'Primavera XML · Fechas planificadas' };
}
function readXml(text: string) {
  if (/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text))
    throw Error('Exporta un XML sin entidades ni referencias externas.');
  const root = new DOMParser().parseFromString(text, 'application/xml').documentElement;
  if (root.localName === 'Project' && root.namespaceURI === 'http://schemas.microsoft.com/project')
    return projectXml(root);
  if (root.localName === 'APIBusinessObjects') return primaveraXml(root);
  throw Error('El archivo no es un XML legible de Project o Primavera P6.');
}
function xerRow(table: string, row: Lookup, source: Source) {
  if (table === 'TASK')
    source.lines.push({
      code: row.task_id ?? '',
      title: row.task_name ?? '',
      from: row.target_start_date ?? '',
      due: row.target_end_date ?? '',
      milestone: ['TT_Mile', 'TT_FinMile'].includes(row.task_type ?? ''),
    });
  else
    source.edges.push({
      prior: row.pred_task_id ?? '',
      next: row.task_id ?? '',
      supported: row.pred_type === 'PR_FS' && Number(row.lag_hr_cnt) === 0,
    });
}
function xerFields(names: string[]) {
  if (names.length > 512) throw Error('Demasiadas columnas en el archivo XER.');
  return names;
}
function checkHeader(text: string) {
  if (!/^%E\s*$/m.test(text)) throw Error('El archivo XER está incompleto.');
  if (!text.startsWith('ERMHDR\t')) throw Error('Falta la cabecera de Primavera XER.');
}
function readXer(text: string): Source {
  checkHeader(text);
  const source: Source = { name: 'Primavera XER · Fechas objetivo', lines: [], edges: [] };
  let table = '',
    names: string[] = [];
  const projects = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const [op, ...values] = line.split('\t');
    if (op === '%T') {
      table = values[0] ?? '';
      names = [];
    }
    if (op === '%F') names = xerFields(values);
    if (op !== '%R' || !['TASK', 'TASKPRED'].includes(table)) continue;
    const row = Object.fromEntries(names.map((name, i) => [name, values[i]?.trim() ?? '']));
    if (row.proj_id) projects.add(row.proj_id);
    xerRow(table, row, source);
  }
  if (projects.size > 1) throw Error('Exporta un único proyecto de Primavera por archivo.');
  return source;
}
function decode(bytes: Uint8Array, format: string) {
  if (bytes.length > 8 * 1024 * 1024) throw Error('Elige un archivo de hasta 8 MB.');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    if (format === 'xer') return new TextDecoder('windows-1252').decode(bytes);
    throw Error('Exporta el XML con codificación UTF-8.');
  }
}
function day(value: string) {
  const date = value.slice(0, 10);
  if (
    !/^\d{4}-\d\d-\d\d(?:[T ]\d\d:\d\d.*)?$/.test(value) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw Error('fecha ausente o inválida');
  return date;
}
function activity(line: Line): Activity {
  const due = day(line.due);
  const from = day(line.from);
  const duration = (Date.parse(due) - Date.parse(from)) / 86400000 + 1;
  if (duration < 1 || duration > 10000) throw Error('intervalo fuera de rango');
  if (!line.title || !line.code) throw Error('falta el nombre o identificador');
  return {
    id: crypto.randomUUID(),
    title: line.title,
    due,
    duration: line.milestone ? 0 : duration,
    milestone: line.milestone,
    blocked: false,
  };
}
function connect(edges: Edge[], byCode: Map<string, Activity>, issues: string[]) {
  if (edges.length > 10000) throw Error('Exporta un máximo de 10 000 vínculos por archivo.');
  for (const edge of edges) {
    const prior = byCode.get(edge.prior),
      next = byCode.get(edge.next);
    if (!prior || !next || !edge.supported) {
      issues.push(edge.prior + ' → ' + edge.next + ' · vínculo omitido');
      continue;
    }
    next.after ??= [];
    if (!next.after.includes(prior.id)) next.after.push(prior.id);
  }
}
function labelRows(byCode: Map<string, Activity>) {
  const counts = new Map<string, number>();
  for (const row of byCode.values()) {
    const key = row.title.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const codesById = new Map<string, string>();
  for (const [code, row] of byCode) {
    codesById.set(row.id, code);
    if (counts.get(row.title.toLowerCase())! > 1) row.title += ' · ' + code;
  }
  return codesById;
}
export function exchange(bytes: Uint8Array, format: string) {
  const text = decode(bytes, format);
  const { name, lines, edges } = format === 'xer' ? readXer(text) : readXml(text);
  if (!lines.length || lines.length > 5000)
    throw Error('Exporta de 1 a 5000 actividades sin resúmenes.');
  const byCode = new Map<string, Activity>(),
    issues: string[] = [];
  const codes = new Set<string>();
  for (const line of lines) {
    if (line.code && codes.has(line.code)) throw Error('Identificador repetido: ' + line.code);
    codes.add(line.code);
    try {
      byCode.set(line.code, activity(line));
    } catch (e) {
      issues.push((line.code || line.title) + ' · ' + (e as Error).message);
    }
  }
  connect(edges, byCode, issues);
  const codesById = labelRows(byCode);
  const rows = [...byCode.values()];
  const message =
    name +
    ' · Días naturales sin horas, recursos ni calendarios de origen. Solo vínculos fin a inicio sin espera. Los nombres repetidos incluyen su código.';
  return { message, rows, issues, lines, codesById, name };
}
function sourceTime(value: string) {
  try {
    const date = day(value);
    return (
      displayDate(date) +
      (value.length > 10 ? ' ' + value.slice(11).replace(/^(\d{2}:\d{2}):00$/, '$1') : '')
    );
  } catch {
    return 'Fecha sin validar · ' + value;
  }
}
export function exchangeIndex(bytes: Uint8Array, format: string) {
  const result = exchange(bytes, format);
  return {
    caption: result.name + ' · Horario del archivo de origen',
    sections: result.lines.map((line) => ({
      title: line.title,
      detail: line.code,
      body: sourceTime(line.from) + ' → ' + sourceTime(line.due),
    })),
  };
}
