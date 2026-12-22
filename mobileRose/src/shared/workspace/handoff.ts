import { readCsv } from '@rose/plan-review/csv';
import { entries, isDate } from './agent';
import type { Project } from './model';

export function visits(p: Project) {
  return entries(p)
    .filter((e) => e.kind === 'visita' && e.status === 'confirmed')
    .map((e) => ({ date: e.created, title: p.tasks[e.task]!.title, note: e.body }));
}
function data(p: Project) {
  return {
    version: 1,
    source: 'duspine-mobile',
    project: p.name,
    tasks: p.tasks.map(({ title, due, blocked, owner }) => ({
      title,
      due,
      blocked,
      owner: owner ?? '',
    })),
    reports: p.reports.map(({ date, title, quantity, unit, note, blocked, files }) => ({
      date,
      title,
      quantity,
      unit,
      note,
      blocked,
      files: files.map((f) => f.name),
    })),
    visits: visits(p),
  };
}
export function handoff(p: Project) {
  return JSON.stringify(data(p));
}
export function transferParts(p: Project) {
  const full = data(p);
  const rows = [...full.tasks, ...full.reports, ...full.visits];
  const parts: {
    message: string;
    tasks: number;
    reports: number;
    visits: number;
    start: number;
    end: number;
  }[] = [];
  const reports = full.tasks.length;
  const visits = reports + full.reports.length;
  let start = 0;
  while (start < rows.length) {
    let end = start;
    let size = JSON.stringify({ ...full, tasks: [], reports: [], visits: [] }).length;
    while (end < rows.length) {
      const length = JSON.stringify(rows[end]).length + 1;
      if (size + length > 120000 && start !== end) break;
      size += length;
      end++;
    }
    const batch = {
      ...full,
      tasks: full.tasks.slice(start, end),
      reports: full.reports.slice(Math.max(0, start - reports), Math.max(0, end - reports)),
      visits: full.visits.slice(Math.max(0, start - visits), Math.max(0, end - visits)),
    };
    parts.push({
      message: JSON.stringify(batch),
      tasks: batch.tasks.length,
      reports: batch.reports.length,
      visits: batch.visits.length,
      start: start + 1,
      end,
    });
    start = end;
  }
  return parts;
}

function scheduleHeader(header?: string[]) {
  return header?.[0]?.toLowerCase() === 'tarea' && header[1]?.toLowerCase() === 'fecha';
}

function taskRows(csv: string) {
  if (csv.length > 65536) throw Error('Reduce el texto a 65 536 caracteres.');
  const table: string[][] = [];
  const { cells } = readCsv(new TextEncoder().encode(csv.trim()));
  for (const { row, col, value } of cells) {
    if (col > 2 || row > 101)
      throw Error('Usa solo Tarea y Fecha, con un máximo de 100 actividades.');
    const line = (table[row - 1] ??= []);
    line[col - 1] = value.trim();
  }
  const [header, ...rows] = table;
  if (!scheduleHeader(header) || !rows.length) throw Error('Usa Tarea,Fecha y de 1 a 100 filas.');
  return rows;
}
export function parseSchedule(csv: string, p: Project) {
  const seen = new Set(p.tasks.map((t) => t.title.toLowerCase()));
  return taskRows(csv).map((row, i) => {
    const [title, due] = row ?? [];
    const prefix = 'Fila ' + (i + 2) + ': ';
    if (!title || title.length > 100 || /[\r\n]/.test(title))
      throw Error(prefix + 'escribe una actividad de hasta 100 caracteres en una línea.');
    if (seen.has(title.toLowerCase()))
      throw Error(prefix + '«' + title + '» ya existe en la obra o en otra fila.');
    if (!due || !isDate(due))
      throw Error(prefix + 'revisa la fecha de «' + title + '». Usa AAAA-MM-DD.');
    seen.add(title.toLowerCase());
    return { title, due };
  });
}
