import { SaxesParser } from 'saxes';

type Fields = Record<string, string>;
type Item = { code: string; title: string; from: string; due: string };
type Preview = { caption: string; rows: Item[] };

function readRecord(fields: Fields, project: boolean): Item {
  const keys = project
    ? ['UID', 'Name', 'Start', 'Finish']
    : ['ObjectId', 'Name', 'PlannedStartDate', 'PlannedFinishDate'];
  const [code = '', title = '', from = '', due = ''] = keys.map((key) => fields[key]?.trim());
  return { code, title, from, due };
}
function recordTag(path: string, project: boolean) {
  return path === (project ? 'Project/Tasks/Task' : 'APIBusinessObjects/Project/Activity');
}
function keep(record: Fields, project: boolean) {
  return !project || !(record.UID === '0' || record.Summary === '1' || record.IsNull === '1');
}
function xml(text: string): Preview {
  if (/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text)) throw Error();
  const parser = new SaxesParser({ xmlns: true });
  const rows: Item[] = [];
  const path: string[] = [];
  let fields: Fields = Object.create(null),
    project = false,
    projects = 0;
  parser.on('opentag', (tag) => {
    path.push(tag.local);
    if (path.length > 64 || rows.length > 5000) throw Error();
    if (path.length === 1)
      project = tag.local === 'Project' && tag.uri === 'http://schemas.microsoft.com/project';
    if (path.join('/') === 'APIBusinessObjects/Project') projects++;
    if (recordTag(path.join('/'), project)) fields = Object.create(null);
  });
  function content(value: string) {
    if (path.length !== 4 || !recordTag(path.slice(0, -1).join('/'), project)) return;
    const key = path[3]!;
    fields[key] = (fields[key] ?? '') + value;
  }
  parser.on('text', content);
  parser.on('cdata', content);
  parser.on('closetag', () => {
    if (recordTag(path.join('/'), project) && keep(fields, project))
      rows.push(readRecord(fields, project));
    path.pop();
  });
  parser.write(text).close();
  if (!project && projects !== 1) throw Error();
  return {
    caption: project ? 'Project XML · Inicio y fin' : 'Primavera XML · Fechas planificadas',
    rows,
  };
}
function validateXer(text: string) {
  if (!text.startsWith('ERMHDR\t') || !/^%E\s*$/m.test(text)) throw Error();
}
function xer(text: string): Preview {
  validateXer(text);
  const rows: Item[] = [];
  let table = '',
    columns: string[] = [];
  const projects = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const [op, ...cells] = line.split('\t');
    if (op === '%T') {
      table = cells[0] ?? '';
      columns = [];
    }
    if (op === '%F') columns = cells;
    if (table !== 'TASK' || op !== '%R') continue;
    if (rows.length >= 5000 || columns.length > 512) throw Error();
    const get = (key: string) => cells[columns.indexOf(key)]?.trim() ?? '';
    projects.add(get('proj_id'));
    rows.push({
      code: get('task_id'),
      title: get('task_name'),
      from: get('target_start_date'),
      due: get('target_end_date'),
    });
  }
  if (projects.size > 1) throw Error();
  return { caption: 'Primavera XER · Fechas objetivo', rows };
}
export function planFile(bytes: Uint8Array, format: string) {
  if (bytes.length > 2 * 1024 * 1024) throw Error('size');
  const text = new TextDecoder().decode(bytes);

  const preview = format === 'xer' ? xer(text) : xml(text);
  if (
    !preview.rows.length ||
    preview.rows.length > 5000 ||
    preview.rows.some(
      (row) => !row.title || !row.code || Object.values(row).some((value) => value.includes('�')),
    )
  )
    throw Error();
  return preview;
}
