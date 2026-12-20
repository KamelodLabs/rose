import { appendMobile, type RecordEntry } from '../journal';
import { calendar, end, type Task } from './planning';

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (typeof v === 'object' && v !== null ? (v as Obj) : {});
function string(v: unknown, optional = false) {
  if (typeof v !== 'string' || (!optional && !v.trim()))
    throw Error('Falta un campo de texto obligatorio.');
  return v.trim();
}
function block(v: unknown) {
  if (typeof v !== 'boolean') throw Error('Falta el estado del bloqueo.');
  return v ? 'Bloqueada' : 'Sin bloqueo';
}
function array(v: unknown) {
  if (!Array.isArray(v)) throw Error('Falta una lista de tareas, visitas, reportes o adjuntos.');
  return v as unknown[];
}
function date(v: unknown, dayOnly = false) {
  const value = string(v, dayOnly);
  if (!value && dayOnly) return '';
  const d = new Date(value);
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, dayOnly ? 10 : 24) !== value)
    throw Error('Fecha no válida.');
  return value;
}
function report(r: Obj) {
  const qty = string(r.quantity);
  if (!/^\d{1,9}([.,]\d{1,3})?$/.test(qty) || (!r.blocked && !Number(qty.replace(',', '.'))))
    throw Error('Cantidad no válida.');
  const files = array(r.files).map((f) => string(f));
  return [
    qty + ' ' + string(r.unit),
    string(r.note),
    block(r.blocked),
    ...files.map((f) => 'Adjunto: ' + f),
  ].join('\n');
}
function task(r: Obj) {
  const due = date(r.due, true);
  return [string(r.owner, true) || 'Sin responsable', due || 'Sin fecha', block(r.blocked)].join(
    ' · ',
  );
}
export type Incoming = {
  sourceKey: string;
  title: string;
  task: string;
  at: string;
  body: string;
  activity?: string;
};
function recordLabel(kind: Kind, r: Obj) {
  if (kind !== 'Reporte' || r.quantity !== '1') return kind;
  if (r.unit === 'incidencia') return 'Incidencia';
  if (r.unit === 'evidencia') return 'Evidencia';
  return kind;
}
type Kind = 'Tarea' | 'Reporte' | 'Visita';
function row(v: unknown, project: string, kind: Kind, i: number): Incoming {
  try {
    const record = obj(v);
    const title = string(record.title);
    const at = kind === 'Tarea' ? '' : date(record.date);
    const content =
      kind === 'Tarea' ? task(record) : kind === 'Reporte' ? report(record) : string(record.note);
    return {
      sourceKey: JSON.stringify([project, kind, title, at]),
      title: recordLabel(kind, record) + ' móvil · ' + title,
      task: title,
      at,
      body: content + '\nOrigen: ' + project,
    };
  } catch (e) {
    throw Error(kind + ' ' + (i + 1) + ': ' + (e as Error).message);
  }
}
function parse(raw: string) {
  if (raw.length > 2000000) throw Error('El texto excede dos millones de caracteres.');
  let data: Obj;
  try {
    data = obj(JSON.parse(raw));
  } catch {
    throw Error('No es un JSON válido. Copia el paquete completo desde la aplicación móvil.');
  }
  if (data.source !== 'duspine-mobile' || data.version !== 1)
    throw Error('Se requiere un paquete Duspine móvil versión 1.');
  const project = string(data.project);
  const tasks = array(data.tasks).map((v, i) => row(v, project, 'Tarea', i));
  const visits = array(data.visits).map((v, i) => row(v, project, 'Visita', i));
  const reports = array(data.reports).map((v, i) => row(v, project, 'Reporte', i));
  const all = [...reports, ...visits, ...tasks];
  if (!all.length) throw Error('El paquete está vacío.');
  return { project, all };
}
export function inspect(raw: string, records: RecordEntry[]) {
  const { project, all } = parse(raw);
  const known = new Map(records.map((r) => [r.sourceKey, r.body]));
  const rows: Incoming[] = [];
  const skipped: string[] = [];
  for (const item of all) {
    const previous = known.get(item.sourceKey);
    if (previous !== undefined) {
      const label =
        previous === item.body ? 'Duplicado' : 'Conflicto · mismo origen y contenido distinto';
      skipped.push(label + ': ' + item.title);
    } else {
      rows.push(item);
      known.set(item.sourceKey, item.body);
    }
  }
  return { project, rows, skipped };
}
export function commitBatch(id: string, rows: Incoming[]) {
  appendMobile(
    id,
    rows.map(({ sourceKey, title, body, at, activity }) => ({
      sourceKey,
      title,
      body,
      at: at || new Date().toISOString(),
      id: crypto.randomUUID(),
      type: 'campo',
      activity,
    })),
  );
}

export function csv(start: string, rows: Task[]) {
  if (!start) throw Error('Define la fecha de inicio para calcular los vencimientos.');
  if (!rows.length || rows.length > 100) throw Error('Filtra la vista entre 1 y 100 actividades.');
  const names = rows.map((t) => t.name.trim());
  const separator = names.some((n) => n.includes(',')) ? ';' : ',';
  const seen = new Set<string>();
  const lines = rows.map((t, i) => {
    const name = names[i]!;
    if (
      !name ||
      name.length > 100 ||
      name.includes(separator) ||
      /[\r\n]/.test(name) ||
      /^[=+@-]/.test(name) ||
      seen.has(name.toLowerCase())
    )
      throw Error('Fila ' + (i + 2) + ': nombre duplicado, inseguro o incompatible con CSV móvil.');
    seen.add(name.toLowerCase());
    return name + separator + date(calendar(start, end(t)), true);
  });
  return ['Tarea' + separator + 'Fecha', ...lines].join('\n');
}
