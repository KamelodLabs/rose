import { useState } from 'react';
import { displayDate } from '@/shared/continuity/display';
import Link from 'next/link';
import { progress } from '@/shared/continuity/calendar';
import { percentage } from '@/shared/continuity/ledger';
import { closed, type Thread } from '@/shared/continuity/coordination';
import type { SharedProject, Activity } from '@/shared/continuity/project';

function source(t: Thread) {
  return '/resumen?vista=control#' + t.id;
}
function next(t: Activity, today: string) {
  if (t.done) return 'Terminada';
  if (t.blocked) return 'Bloqueada';
  if (!t.due) return 'Sin fecha';
  return t.due < today ? 'Vencida · ' + displayDate(t.due) : displayDate(t.due);
}
export function DigestRow({
  project,
  task,
  today,
}: {
  project: SharedProject;
  task: Activity;
  today: string;
}) {
  const v = progress(project, task, today);
  const reports = project.reports.filter((r) => r.taskId === task.id);
  const missing = reports.length ? 'Sin avances aprobados con meta comparable' : 'Sin reportes';
  return (
    <Link href={'/programa#' + task.id} className="grid grow gap-1 hover:underline">
      <strong>
        {task.title} · {next(task, today)}
      </strong>
      <span className="text-sm text-muted">
        Plan {percentage(v.planned)} ·{' '}
        {v.actual === null ? missing : 'Real ' + percentage(v.actual)} ·{' '}
        {task.owner || 'Sin asignar'}
      </span>
    </Link>
  );
}
export function Brief({ project: p }: { project: SharedProject }) {
  const [yesterday] = useState(() => Date.now() - 86400000);
  const recent = p.reports.filter((r) => Date.parse(r.date) >= yesterday);
  const decisions = p.threads?.filter((t) => Date.parse(t.events.at(-1)!.date) >= yesterday) ?? [];
  const companies = [...new Set(p.members?.map((m) => m.company).filter(Boolean))];
  return (
    <div className="grid gap-3 text-sm">
      <details>
        <summary className="cursor-pointer">
          Últimas 24 horas · {recent.length + decisions.length} registros con cambios
        </summary>
        {recent.map((r) => (
          <Link key={r.id} className="block py-1 underline" href={'/evidencia#' + r.id}>
            {r.title} · {r.note}
          </Link>
        ))}
        {decisions.map((t) => (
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
