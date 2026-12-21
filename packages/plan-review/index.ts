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
