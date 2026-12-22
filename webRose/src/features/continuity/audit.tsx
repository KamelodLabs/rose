import {
  batch,
  findings,
  program,
  stale,
  controls,
  auditLabels,
  explanation,
  successors,
} from '@rose/plan-review';
import { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Button } from '@/shared/ui/button';
import type { Turn } from '@/shared/continuity/project';
import { usePage } from './window';
import type { Access } from './coordination';

export function AuditRunner({ project, update }: Access) {
  const turn = project.turns?.find((t) => t.audit?.device === 'web' && t.status === 'confirmed');
  useEffect(() => {
    if (!turn?.audit) return;
    return batch(program(project.tasks), turn.audit, (patch) =>
      update({
        ...project,
        turns: project.turns?.map((t) => (t === turn ? { ...t, ...patch } : t)),
      }),
    );
  }, [turn, project, update]);
  return null;
}
export function AuditReply({ project, turn, update }: Access & { turn: Turn }) {
  const plan = useMemo(() => program(project.tasks), [project.tasks]);
  const a = turn.audit!;
  const changed = stale(plan, a);
  const rows = findings(plan, a);
  const page = usePage(rows, 'Actividades con riesgo', turn.created);
  const count = a.counts.length;
  return (
    <article tabIndex={-1} className="studio-result grid gap-3">
      <header>
        <span className="text-sm text-muted">
          {project.name} · {auditLabels[turn.status]}
        </span>
        <h3 className="font-semibold">Riesgos del programa</h3>
      </header>
      {a.device === 'mobile' && turn.status === 'confirmed' && (
        <p>En el móvil. Pausa y reanuda para continuar aquí.</p>
      )}
      <p>
        Bloqueos y vencimientos
        {a.focus === 'all' ? ' · Desvíos de línea base · Fechas y responsables faltantes' : ''}
      </p>
      <p className="text-sm text-muted">{explanation(a, turn.status)}</p>
      {changed ? (
        <p role="alert">
          El programa o la fecha de corte cambiaron. Vuelve a revisar para actualizar los
          resultados.
        </p>
      ) : (
        <>
          {turn.status !== 'done' && (
            <progress
              className="w-full h-1.5"
              style={{ accentColor: 'var(--chart-financial)' }}
              aria-label="Actividades revisadas"
              value={count}
              max={plan.rows.length}
            />
          )}
          <div role="status" className="flex flex-wrap justify-between gap-2 tabular-nums">
            <span>
              {count} de {plan.rows.length} revisadas
            </span>
            <strong>{rows.length} con riesgo</strong>
          </div>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {controls(plan, a, turn.status).map(({ label, change }, i) => (
          <Button
            key={label}
            variant={i || turn.status === 'done' ? 'secondary' : 'primary'}
            onClick={() => {
              const patch = change();
              update({
                ...project,
                turns: project.turns?.map((t) => (t === turn ? { ...t, ...patch } : t)),
              });
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      {rows.length > 0 && (
        <p className="text-sm text-muted">
          Bloqueos primero. Se cuentan sucesoras directas e indirectas sin repetir.
        </p>
      )}
      {page.controls}
      {page.items.map(({ row, detail, count }) => (
        <Link
          key={row.id}
          href={'/programa?tarea=' + encodeURIComponent(row.id) + '#' + row.id}
          className="flex flex-wrap justify-between gap-2 border-t border-line py-3 hover:underline"
        >
          <span>
            <strong>{row.title}</strong>
            <span className="block text-sm text-muted">{detail}</span>
          </span>
          <span className="text-sm">{successors(count)} →</span>
        </Link>
      ))}
    </article>
  );
}
