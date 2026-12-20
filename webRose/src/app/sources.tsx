import Link from 'next/link';
import type { Goal } from './goals';
import type { Workspace } from './journal';
import { issueCode } from '@/shared/lib/record-labels';

function Timeline({ plan }: { plan: NonNullable<Workspace['plan']> }) {
  const days = Math.max(1, plan.days);
  return (
    <ol className="studio-list">
      {plan.rows.map(({ name, startDay, durationDays }, i) => (
        <li key={i}>
          <div className="flex justify-between gap-2">
            <span>{name}</span>
            <span className="shrink-0 tabular-nums">
              Día {startDay} · {durationDays} d
            </span>
          </div>
          <div aria-hidden className="my-2 h-1.5 overflow-hidden rounded-full bg-inset">
            <div
              className="h-full rounded-full bg-primary"
              style={{
                marginLeft: (100 * (startDay - 1)) / days + '%',
                width: (100 * durationDays) / days + '%',
              }}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}
function Delta({ changes }: { changes: NonNullable<Workspace['plan']>['changes'] }) {
  if (!changes) return <p>Se necesitan dos revisiones para comparar.</p>;
  return (
    <>
      <p>
        Fin previsto · día {changes.endDay.from} → día {changes.endDay.to}
      </p>
      {changes.activities.length ? (
        <ul className="studio-list">
          {changes.activities.map((row, i) => (
            <li key={i} className="flex justify-between gap-3">
              <span>{row.name}</span>
              <strong className="shrink-0">
                {row.kind === 'added'
                  ? 'Nueva'
                  : row.kind === 'removed'
                    ? 'Retirada'
                    : (row.days > 0 ? '+' : '') +
                      row.days +
                      (Math.abs(row.days) === 1 ? ' día' : ' días')}
              </strong>
            </li>
          ))}
        </ul>
      ) : (
        <p>Sin cambios en partidas ni días de término.</p>
      )}
    </>
  );
}
function Issues({ work, unassigned }: { work: Workspace; unassigned: boolean }) {
  const issues = work.issues.filter((i) => i.status !== 'closed' && (!unassigned || !i.assignee));
  if (!issues.length)
    return <p>{unassigned ? 'Sin pendientes por asignar.' : 'Sin incidencias abiertas.'}</p>;
  return (
    <ul className="studio-list">
      {issues.map((i) => (
        <li key={i.number}>
          <Link href={'/evidencia?incidencia=' + i.number}>
            {issueCode(i.number)} · {i.title}
          </Link>
          <p className="text-muted">
            {i.place} · {i.assignee || 'Sin asignar'}
          </p>
          {i.photos?.length ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {i.photos.map((id, index) => (
                <a
                  href={'/evidencia/foto/' + encodeURIComponent(id)}
                  key={id}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Foto {index + 1}
                </a>
              ))}
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
function Risks({ work, goal }: { work: Workspace; goal: Goal }) {
  const critical = work.activities.filter((a) => a.critical);
  const unassigned = /sin (asignar|responsable)/i.test(goal.prompt);
  return (
    <>
      <strong>{unassigned ? 'Pendientes sin asignar' : 'Incidencias abiertas'}</strong>
      <Issues work={work} unassigned={unassigned} />
      {unassigned ? null : (
        <>
          <Link href="/programa">Ruta crítica · {critical.length}</Link>
          <ul className="studio-list">
            {critical.map((a, i) => (
              <li key={i}>
                {a.name}
                <div className="text-muted">
                  {a.program} · {a.underWay ? 'Programada para hoy' : 'Fuera del periodo de hoy'}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
export function Sources({ work, goal }: { work: Workspace; goal: Goal }) {
  if (goal.stage === 'cancelled') return null;
  if (goal.kind === 'risk') return <Risks work={work} goal={goal} />;
  if (goal.kind === 'report')
    return (
      <details>
        <summary>Consultar incidencias y fotos actuales</summary>
        <Issues work={work} unassigned={false} />
      </details>
    );
  if (!['comparison', 'schedule'].includes(goal.kind)) return null;
  const plan = work.plan;
  return (
    <>
      <Link href="/programa">{plan?.title ?? 'Subir el primer programa'}</Link>
      {plan &&
        (goal.kind === 'schedule' ? <Timeline plan={plan} /> : <Delta changes={plan.changes} />)}
    </>
  );
}
