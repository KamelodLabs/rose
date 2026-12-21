export type Row = {
  id: string;
  title: string;
  done?: boolean;
  owner?: string;
  due: string;
  baseline?: string;
  blocked: boolean;
  after?: string[];
};
export type Audit = {
  device?: 'web' | 'mobile';
  date: string;
  revision: string;
  counts: number[];
  focus: 'all' | 'delays';
  at: string;
};
export function asksReview(prompt: string) {
  return /^(?:por favor[, ]+)?(?:audita|revisa|analiza|eval[uú]a)\s+(?:(?:los |el |mi |todo el )?(?:riesgos|programa|cronograma|plan de obra))\b/i.test(
    prompt.trim(),
  );
}
export function validAudit(a?: Audit) {
  if (a === undefined) return true;
  return (
    !!a &&
    (a.device === undefined || a.device === 'web' || a.device === 'mobile') &&
    typeof a.revision === 'string' &&
    typeof a.date === 'string' &&
    ['all', 'delays'].includes(a.focus) &&
    Number.isFinite(Date.parse(a.at)) &&
    Array.isArray(a.counts) &&
    a.counts.every((n) => Number.isSafeInteger(n) && n >= -1)
  );
}
export function reasons(row: Row, date: string, focus: Audit['focus']) {
  const issues: string[] = [];
  if (row.done) return issues;
  if (row.blocked) issues.push('Bloqueada');
  if (row.due && row.due < date) issues.push('Vencida');
  if (focus === 'all') {
    if (!row.due) issues.push('Sin fecha');
    if (row.baseline && row.due > row.baseline) issues.push('Fuera de línea base');
    if (!row.owner?.trim()) issues.push('Sin responsable');
  }
  return issues;
}
export function program(rows: Row[], date = new Date().toLocaleDateString('sv-SE')) {
  const next = new Map<string, string[]>();
  for (const row of rows) {
    if (row.done) continue;
    for (const id of row.after ?? []) {
      const edges = next.get(id) ?? [];
      edges.push(row.id);
      next.set(id, edges);
    }
  }
  // Exact revision of the inputs that affect the traversal, independent of optional field defaults.
  const revision = JSON.stringify(
    rows.map((r) => [
      r.id,
      !!r.done,
      !!r.blocked,
      r.due,
      !!r.owner?.trim(),
      r.after ?? [],
      ...(r.baseline ? [r.baseline] : []),
    ]),
  );
  return { rows, date, revision, next };
}
type Plan = ReturnType<typeof program>;
export function begin(plan: Plan, focus: Audit['focus'] = 'all'): Audit {
  return {
    date: plan.date,
    revision: plan.revision,
    focus,
    counts: [],
    at: new Date().toISOString(),
  };
}
export function stale(plan: Plan, a: Audit) {
  return a.date !== plan.date || a.revision !== plan.revision || a.counts.length > plan.rows.length;
}
function downstream(next: Plan['next'], id: string) {
  const seen = new Set([id]);
  const stack = [id];
  while (stack.length) {
    for (const to of next.get(stack.pop()!) ?? []) {
      if (seen.has(to)) continue;
      seen.add(to);
      stack.push(to);
    }
  }
  return seen.size - 1;
}
export function advanceAudit(plan: Plan, a: Audit, limit = 128): Audit {
  if (stale(plan, a)) return a;
  const counts = a.counts.slice();
  const stop = Math.min(counts.length + limit, plan.rows.length);
  const start = Date.now();
  while (counts.length < stop) {
    const row = plan.rows[counts.length]!;
    counts.push(reasons(row, a.date, a.focus).length ? downstream(plan.next, row.id) : -1);
    if (Date.now() - start >= 12) break;
  }
  return { ...a, counts, at: new Date().toISOString() };
}
export function findings(plan: Plan, a: Audit) {
  if (stale(plan, a)) return [];
  return a.counts
    .flatMap((count, index) => {
      const row = plan.rows[index]!;
      if (count < 0) return [];
      return [{ row, index, count, detail: reasons(row, a.date, a.focus).join(' · ') }];
    })
    .sort(
      (x, y) =>
        Number(y.row.blocked) - Number(x.row.blocked) || y.count - x.count || x.index - y.index,
    );
}

type Status = 'review' | 'paused' | 'confirmed' | 'canceled' | 'done';
export const auditLabels = {
  review: 'Por revisar',
  paused: 'En pausa',
  confirmed: 'Revisando programa',
  canceled: 'Revisión cancelada',
  done: 'Revisión completa',
  undone: 'Descartado',
};
export function checkpoint(audit: Audit, status: Status) {
  return { audit, status, body: 'Riesgos del programa · ' + auditLabels[status] };
}
export function batch(plan: Plan, a: Audit, save: (patch: ReturnType<typeof checkpoint>) => void) {
  let timer: ReturnType<typeof setTimeout>;
  let part = a;
  const end = Math.min(a.counts.length + 1024, plan.rows.length);
  function step() {
    if (stale(plan, part)) {
      save(checkpoint(part, 'paused'));
      return;
    }
    part = advanceAudit(plan, part);
    if (part.counts.length < end) timer = setTimeout(step, 0);
    else save(checkpoint(part, end === plan.rows.length ? 'done' : 'confirmed'));
  }
  timer = setTimeout(step, 0);
  return () => clearTimeout(timer);
}
export function controls(
  plan: Plan,
  a: Audit,
  status: keyof typeof auditLabels,
  device: Audit['device'] = 'web',
) {
  const restart = {
    label: 'Revisar de nuevo',
    change: () => checkpoint(begin(plan, a.focus), 'review'),
  };
  if (status === 'canceled' || status === 'done' || stale(plan, a)) return [restart];
  const stop = { label: 'Cancelar revisión', change: () => checkpoint(a, 'canceled') };
  if (status === 'confirmed')
    return [{ label: 'Pausar revisión', change: () => checkpoint(a, 'paused') }, stop];
  return [
    {
      label: status === 'review' ? 'Iniciar revisión' : 'Reanudar revisión',
      change: () => checkpoint({ ...a, device }, 'confirmed'),
    },
    {
      label: a.focus === 'all' ? 'Solo bloqueos y vencimientos' : 'Incluir datos faltantes',
      change: () => checkpoint(begin(plan, a.focus === 'all' ? 'delays' : 'all'), 'review'),
    },
    stop,
  ];
}

export function explanation(a: Audit, status: keyof typeof auditLabels) {
  if (status === 'review')
    return 'Dosp revisará las actividades pendientes mientras la obra esté abierta. No modificará fechas.';
  if (status === 'paused')
    return 'El avance está guardado. Si cambias los criterios, la revisión empezará de nuevo.';
  if (status === 'confirmed')
    return 'Puedes seguir trabajando en esta obra. Dosp guardará el avance por bloques.';
  if (status === 'done')
    return (
      'Corte del ' +
      a.date.split('-').reverse().join('/') +
      (a.device === 'mobile' ? ' · Desde el móvil' : ' · Desde la web')
    );
  return 'Revisión interrumpida. Los resultados son parciales.';
}
export function successors(n: number) {
  if (!n) return 'Sin sucesoras pendientes';
  return n === 1 ? '1 sucesora pendiente' : n + ' sucesoras pendientes';
}

export type RangeRow = {
  id: string;
  due: string;
  from?: string;
  title?: string;
  duration?: number;
  milestone?: boolean;
};
export type Version = { name: string; created: string; dates: RangeRow[] };
export function compareRanges(left: RangeRow[], right: RangeRow[]) {
  const a = new Map(left.map((r) => [r.id, r]));
  const b = new Map(right.map((r) => [r.id, r]));
  const ids = new Set([...a.keys(), ...b.keys()]);
  return [...ids].map((id) => {
    const before = a.get(id),
      after = b.get(id);
    const label = after?.title || before?.title || id;
    const delta =
      before?.due && after?.due
        ? (Date.parse(after.due) - Date.parse(before.due)) / 86400000
        : null;
    const changed =
      !before ||
      !after ||
      before.due !== after.due ||
      (before.duration !== undefined &&
        after.duration !== undefined &&
        before.duration !== after.duration) ||
      (before.from !== undefined && after.from !== undefined && before.from !== after.from);
    return { id, label, before, after, delta, changed };
  });
}
export function displacement(delta: number | null) {
  if (delta === null) return 'Sin comparación de fin';
  if (delta === 0) return 'Mismo fin';
  return (delta > 0 ? '+' : '') + delta + (Math.abs(delta) === 1 ? ' día' : ' días');
}

export function frontPath(value?: string) {
  return (value ?? '')
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' / ');
}
export type Phase = {
  path: string;
  name: string;
  depth: number;
  total: number;
  finished: number;
  blocked: number;
  undated: number;
  first: string;
  last: string;
};
type Structured = { plan?: { front?: string }; due: string; done?: boolean; blocked: boolean };
export type Outline<T> = { phase: Phase } | { task: T; depth: number };
type Branch<T> = { summary: Phase; children: Map<string, Branch<T>>; leaves: T[] };
function branch<T>(name: string, path: string, depth: number): Branch<T> {
  return {
    children: new Map(),
    leaves: [],
    summary: {
      path,
      name,
      depth,
      total: 0,
      blocked: 0,
      finished: 0,
      first: '',
      last: '',
      undated: 0,
    },
  };
}
function rollup(p: Phase, t: Structured, start: string) {
  p.total++;
  if (t.done) p.finished++;
  if (!t.done && t.blocked) p.blocked++;
  if (!t.due) p.undated++;
  if (start && (!p.first || p.first > start)) p.first = start;
  if (t.due > p.last) p.last = t.due;
}
export function outline<T extends Structured>(
  tasks: T[],
  start: (t: T) => string,
  closed: Set<string>,
  projected?: (t: T) => T,
) {
  const root = branch<T>('', '', -1);
  for (const task of tasks) {
    let parent = root;
    const row = projected?.(task) ?? task;
    const front = frontPath(task.plan?.front);
    if (front) {
      const date = start(row);
      for (const name of front.split(' / ')) {
        const prefix = parent.summary.path;
        const child: Branch<T> =
          parent.children.get(name) ??
          branch<T>(name, prefix ? prefix + ' / ' + name : name, parent.summary.depth + 1);
        parent.children.set(name, child);
        rollup(child.summary, row, date);
        parent = child;
      }
    }
    parent.leaves.push(task);
  }
  const sorted = new Intl.Collator('es', { numeric: true });
  const result: Outline<T>[] = [];
  const pending = [root];
  while (pending.length) {
    const item = pending.pop()!;
    const phase = item.summary;
    if (phase.path) result.push({ phase });
    if (closed.has(phase.path)) continue;
    for (const task of item.leaves) result.push({ task, depth: phase.depth + 1 });
    pending.push(
      ...[...item.children.values()].sort((a, b) => sorted.compare(b.summary.name, a.summary.name)),
    );
  }
  return result;
}
export function togglePhase(fold: Set<string>, path: string) {
  const next = new Set(fold);
  if (!next.delete(path)) next.add(path);
  return next;
}

export type Booking = {
  id: string;
  title: string;
  due: string;
  from: string;
  done?: boolean;
  milestone?: boolean;
  calendar?: number;
  resources?: string[];
};
export function resourceNames(value: string) {
  const names = new Map<string, string>();
  for (const part of value.split(/[,;\n]/)) {
    const name = part.trim().replace(/\s+/g, ' ');
    if (name) names.set(name.toLocaleLowerCase('es'), name);
  }
  return [...names.values()];
}
export function calendarBookings(tasks: Booking[]) {
  const groups = new Map<string, Booking[]>();
  for (const t of tasks) {
    if (t.done || t.milestone) continue;
    for (const name of resourceNames(t.resources?.join(',') ?? '')) {
      const key = name.toLocaleLowerCase('es');
      const group = groups.get(key) ?? [];
      group.push(t);
      groups.set(key, group);
    }
  }
  return groups;
}
function sharedDay(a: Booking, b: Booking) {
  if (!a.due || !b.due) return '';
  const first = Math.max(Date.parse(a.from), Date.parse(b.from));
  const last = Math.min(Date.parse(a.due), Date.parse(b.due));
  const day = new Date(first).getUTCDay() || 7;
  const shared = Math.min(a.calendar ?? 7, b.calendar ?? 7);
  const start = first + (day > shared ? (8 - day) * 86400000 : 0);
  return start <= last ? new Date(start).toISOString().slice(0, 10) : '';
}
export type Conflict = { resource: string; date: string; other: Booking };
export function conflicts(task: Booking, groups: ReturnType<typeof calendarBookings>) {
  if (task.done || task.milestone || !task.due) return [];
  const hits: Conflict[] = [];
  for (const resource of resourceNames(task.resources?.join(',') ?? '')) {
    for (const other of groups.get(resource.toLocaleLowerCase('es')) ?? []) {
      if (task.id === other.id) continue;
      const date = sharedDay(task, other);
      if (date) hits.push({ resource, date, other });
    }
  }
  return hits.sort((a, b) => a.date.localeCompare(b.date));
}
export function asksResources(value: string) {
  return (
    /\b(?:recursos|cuadrillas?|maquinaria|equipos? ocupados?)\b/i.test(value) &&
    /\b(?:conflictos?|solapamientos?|duplicad[oa]s?|ocupad[oa]s?|cruces?|traslapes?|disponibilidad)\b/i.test(
      value,
    )
  );
}
export function resourceScan(rows: Booking[], scope?: string) {
  const groups = calendarBookings(rows);
  const issues: { resource: string; task: Booking; other: Booking; date: string }[] = [];
  const missing = new Set<string>();
  for (const [key, list] of groups) {
    const ordered = list.slice().sort((a, b) => a.from.localeCompare(b.from));
    for (const [index, task] of ordered.entries()) {
      if (scope && task.id !== scope) continue;
      if (!task.due) {
        missing.add(task.id);
        continue;
      }
      for (let j = scope ? 0 : index + 1; j < ordered.length; j++) {
        const other = ordered[j]!;
        if (other.from > task.due) break;
        if (task.id === other.id) continue;
        const date = sharedDay(task, other);
        if (date)
          issues.push({
            task,
            other,
            date,
            resource: task.resources!.find((r) => r.toLocaleLowerCase('es') === key) ?? key,
          });
        if (issues.length >= 100) return { issues, missing, groups, capped: true };
      }
    }
  }
  return { issues, missing, groups, capped: false };
}
export function resourceSummary(scan: ReturnType<typeof resourceScan>) {
  const { issues, missing, capped, groups } = scan;
  if (!groups.size) return 'No hay equipos ni cuadrillas asignados a actividades pendientes.';
  const label = capped
    ? 'Primeros 100 conflictos'
    : issues.length === 1
      ? '1 conflicto de recursos'
      : issues.length + ' conflictos de recursos';
  return label + (missing.size ? ' · Sin fecha: ' + missing.size : '');
}

type Outage = { resource: string; from: string; due: string; line: number };
function validDay(value: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value)
  );
}
export function maintenance(input: string) {
  const periods: Outage[] = [];
  const errors: string[] = [];
  const lines = input.split(/\r?\n/);
  if (lines.length > 100 || input.length > 8000)
    return { periods, errors: ['Máximo 100 líneas y 8 000 caracteres.'] };
  for (const [index, row] of lines.entries()) {
    if (!row.trim()) continue;
    const [resource = '', from = '', due = from, ...rest] = row
      .split(/[;\t,]/)
      .map((s) => s.trim());
    if (!resource || rest.length || !validDay(from) || !validDay(due) || due < from) {
      errors.push('Línea ' + (index + 1) + ' · Revisa equipo, inicio y fin.');
    } else periods.push({ resource, from, due, line: index + 1 });
  }
  if (!periods.length && !errors.length) errors.push('Añade un periodo de mantenimiento.');
  return { periods, errors };
}
export type ToolSession = { log: string[]; source?: string };
export function authorize(source: string, session: ToolSession, now: string): ToolSession {
  const { periods, errors } = maintenance(source);
  if (source && errors.length) return session;
  const event = source ? 'Lectura autorizada · ' + periodCount(periods.length) : 'Acceso retirado';
  return { source: source || undefined, log: [now + ' · ' + event, ...session.log].slice(0, 20) };
}
export function periodCount(n: number) {
  return n === 1 ? '1 periodo' : n + ' periodos';
}
function matchEquipment(groups: Map<string, Booking[]>, key: string) {
  if (groups.has(key)) return { tasks: groups.get(key)!, note: '' };
  const fold = (name: string) => name.normalize('NFD').replace(/\u0301/g, '');
  const possible = [...groups.keys()].filter((k) => fold(k) === fold(key));
  if (possible.length === 1)
    return { tasks: groups.get(possible[0]!)!, note: 'Coincide con ' + possible[0] + ' · ' };
  return {
    tasks: [] as Booking[],
    note: possible.length
      ? 'Varios equipos. Escribe el nombre exacto.'
      : 'Sin reservas pendientes con este nombre',
  };
}
export function checkMaintenance(session: ToolSession, load: () => Booking[]) {
  if (!session.source) return;
  const { periods, errors } = maintenance(session.source);
  if (errors.length) return;
  const groups = calendarBookings(load());
  return periods.map((period) => {
    const key = period.resource.replace(/\s+/g, ' ').toLocaleLowerCase('es');
    const { tasks, note } = matchEquipment(groups, key);
    const matches = tasks.flatMap((task) => {
      const date = sharedDay(task, { ...period, id: '', title: '' });
      return date ? [{ id: task.id, title: task.title, date }] : [];
    });
    const unknown = tasks.filter((t) => !t.due).length;
    return {
      ...period,
      matches,
      detail: !tasks.length
        ? note
        : note +
          (matches.length === 1 ? '1 cruce' : matches.length + ' cruces') +
          (unknown ? ' · Sin fecha: ' + unknown : ''),
    };
  });
}

export type DateWindow = { notBefore?: string; deadline?: string };
function displayLimit(day: string) {
  const [, month, date] = day.split('-');
  const months = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];
  return Number(date) + ' ' + months[Number(month) - 1] + ' ' + day.slice(0, 4);
}
export function dateConflict(
  t: { title: string; due: string; plan?: DateWindow },
  start: () => string,
) {
  const { notBefore, deadline } = t.plan ?? {};
  if (!notBefore && !deadline) return '';
  if ([notBefore, deadline].some((d) => d && !validDay(d)))
    return t.title + ' · Revisa las fechas límite.';
  if (notBefore && deadline && notBefore > deadline)
    return t.title + ' · El inicio mínimo supera la fecha límite.';
  if (!t.due) return '';
  if (deadline && t.due > deadline)
    return (
      t.title +
      ' · Debe terminar a más tardar el ' +
      displayLimit(deadline) +
      '. Fin propuesto: ' +
      displayLimit(t.due) +
      '.'
    );
  if (notBefore && start() < notBefore)
    return (
      t.title +
      ' · No puede iniciar antes del ' +
      displayLimit(notBefore) +
      '. Inicio propuesto: ' +
      displayLimit(start()) +
      '.'
    );
  return '';
}
