import { usePage } from './window';
import { useState } from 'react';

import Link from 'next/link';

import { closed, type Thread } from '@/shared/continuity/coordination';
import type { SharedProject } from '@/shared/continuity/project';

function source(t: Thread) {
  return '/resumen?vista=control#' + t.id;
}
export function Brief({ project: p }: { project: SharedProject }) {
  const [yesterday] = useState(() => Date.now() - 86400000);
  const recent = p.reports.filter((r) => Date.parse(r.date) >= yesterday);
  const decisions = p.threads?.filter((t) => Date.parse(t.events.at(-1)!.date) >= yesterday) ?? [];
  const reports = usePage(recent, 'Cambios en reportes');
  const controlsPage = usePage(decisions, 'Decisiones de hoy');
  const companies = [...new Set(p.members?.map((m) => m.company).filter(Boolean))];
  return (
    <div className="grid gap-3 text-sm">
      <details>
        <summary className="cursor-pointer">
          Últimas 24 horas · {recent.length + decisions.length} registros con cambios
        </summary>
        {reports.controls}
        {reports.items.map((r) => (
          <Link key={r.id} className="block py-1 underline" href={'/evidencia#' + r.id}>
            {r.title} · {r.note}
          </Link>
        ))}
        {controlsPage.controls}
        {controlsPage.items.map((t) => (
          <Link key={t.id} className="block py-1 underline" href={source(t)}>
            {t.kind} · {t.events.at(-1)!.note}
          </Link>
        ))}
      </details>
      {companies.map((c) => {
        const owners = p.members!.filter((m) => m.company === c).map((m) => m.name);
        const assignments = p.tasks.filter((t) => !t.done && owners.includes(t.owner ?? ''));
        const controls = p.threads?.filter((t) => !closed(t) && owners.includes(t.owner)) ?? [];
        return (
          <details key={c}>
            <summary className="cursor-pointer">
              {c} · Pendientes: {controls.length + assignments.length}
            </summary>
            {assignments.map((t) => (
              <Link key={t.id} href={'/programa#' + t.id} className="block py-1 underline">
                {t.owner} · {t.title}
              </Link>
            ))}
            {controls.map((t) => (
              <Link key={t.id} className="block py-1 underline" href={source(t)}>
                {t.owner} · {t.events[0]!.note}
              </Link>
            ))}
          </details>
        );
      })}
    </div>
  );
}
