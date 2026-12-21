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

export function parseSchedule(csv: string, p: Project) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (!/^tarea[,;]fecha$/i.test(header ?? '') || !lines.length || lines.length > 100)
    throw new Error('Usa Tarea,Fecha y de 1 a 100 filas.');
  const seen = new Set(p.tasks.map((t) => t.title.toLowerCase()));
  return lines.map((line, i) => {
    const [title, due, ...rest] = line.split(header![5]!).map((cell) => cell.trim());
    if (
      !title ||
      title.length > 100 ||
      !due ||
      !isDate(due) ||
      rest.length ||
      seen.has(title.toLowerCase())
    )
      throw new Error('Fila ' + (i + 2) + ': revisa duplicados y formato Tarea,AAAA-MM-DD.');
    seen.add(title.toLowerCase());
    return { title, due };
  });
}
