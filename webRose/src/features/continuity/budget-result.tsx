import { useMemo } from 'react';
import Link from 'next/link';
import {
  emptyBudget,
  budgetSummary,
  budgetFilter,
  filters,
  matchesBudget,
  mxn,
  type BudgetFilter,
} from '@rose/plan-review/budget';
import { budgetItems } from '@/shared/continuity/ledger';
import type { SharedProject } from '@/shared/continuity/project';
import { useViewValue, usePage } from './window';

export function BudgetResult({
  project,
  prompt,
  created,
}: {
  project: SharedProject;
  prompt: string;
  created: string;
}) {
  const { tasks, reports, claims, rates, id, name, documents } = project;
  const all = useMemo(
    () => budgetItems({ tasks, reports, claims, rates, id, name, documents }),
    [tasks, reports, claims, rates, id, name, documents],
  );
  const [filter, choose] = useViewValue<BudgetFilter>(
    project.id,
    'cost-filter:' + created,
    budgetFilter(prompt),
  );
  const [query, search] = useViewValue(project.id, 'cost-query:' + created, '');
  const rows = all.filter(
    (r) => matchesBudget(r, filter) && r.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const page = usePage(rows, 'Partidas de Dosp', filter + query);
  return (
    <article className="studio-result grid gap-3 text-sm" tabIndex={-1}>
      <header>
        <h3 className="text-lg font-semibold">Control de costos</h3>
        <p className="text-muted">Programa vigente · {project.name}</p>
      </header>
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Filtrar partidas"
          className="min-w-0 rounded-control border border-line bg-canvas p-2"
          value={filter}
          onChange={(e) => choose(e.target.value as BudgetFilter)}
        >
          {filters.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <input
          aria-label="Partida en Dosp"
          type="search"
          placeholder="Buscar partida…"
          className="min-w-0 flex-1 rounded-control border border-line bg-canvas p-2"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <p
        aria-live="polite"
        className="whitespace-pre-line rounded-control bg-raised p-3 leading-6 tabular-nums"
      >
        {rows.length ? budgetSummary(rows) : emptyBudget(filter, query)}
      </p>
      <details>
        <summary className="cursor-pointer">Cómo se calculan los importes</summary>Solo se valora el
        avance aprobado en la unidad presupuestada, hasta la cantidad prevista. Se descuentan
        estimaciones aprobadas y en revisión. El exceso suma lo comprometido por encima del
        presupuesto de cada partida.
      </details>
      {page.controls}
      {page.items.map(({ id, title, approved, value: v }) => (
        <Link
          key={id}
          href={'/resumen?vista=costos#partida-' + encodeURIComponent(id)}
          className="grid gap-1 border-t border-line py-2 hover:underline"
        >
          <strong>{title} →</strong>
          <span>Campo aprobado · {approved}</span>
          {v ? (
            <>
              <span>
                Presupuesto {mxn(v.total)} · Por estimar {mxn(v.left)}
              </span>
              {v.excess >= 0.005 && <span className="text-danger">Exceso {mxn(v.excess)}</span>}
            </>
          ) : (
            <span>Sin precio</span>
          )}
        </Link>
      ))}
    </article>
  );
}
