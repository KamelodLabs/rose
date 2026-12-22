import {
  ready,
  actions,
  flagged,
  record,
  rules,
  statusText,
  type Monitor,
} from '@/shared/continuity/monitor';
import type { Turn, SharedProject } from '@/shared/continuity/project';
import { displayDate } from '@/shared/continuity/display';
import { Button } from '@/shared/ui/button';
import Link from 'next/link';
import { usePage } from './window';
import type { Access } from './coordination';

export function proposalLink(t: Turn) {
  return (
    '/asistente?' +
    new URLSearchParams({ tarea: t.scope === 'project' ? '' : t.taskId, propuesta: t.created })
  );
}
function matches(p: SharedProject, t: Turn) {
  const day = new Date().toLocaleDateString('sv-SE');
  return p.tasks.filter(
    (a) => (t.scope === 'project' || t.taskId === a.id) && flagged(a, t.monitor!.rule, day),
  );
}
export function Tracking({ project }: { project: SharedProject }) {
  const rows = project.turns?.filter((t) => t.kind === 'meta' && t.status === 'confirmed');
  if (!rows?.length) return null;
  return (
    <section className="grid gap-2">
      <h2 className="font-semibold">En seguimiento con Dosp</h2>
      {rows.map((t) => {
        const count = matches(project, t).length;
        return (
          <Link
            className="flex items-center justify-between gap-3 rounded-control border border-line p-3 text-sm hover:bg-raised"
            key={t.created}
            href={proposalLink(t)}
          >
            <span>
              <strong>{t.body}</strong> ·{' '}
              {t.scope === 'project'
                ? project.name
                : project.tasks.find((a) => a.id === t.taskId)?.title}
            </span>
            <span>{count ? count + ' por atender' : 'Sin pendientes'} →</span>
          </Link>
        );
      })}
    </section>
  );
}
function duplicate(p: SharedProject, t: Turn) {
  return p.turns?.some(
    (o) =>
      o !== t &&
      o.status === 'confirmed' &&
      o.monitor?.rule === t.monitor?.rule &&
      o.scope === t.scope &&
      (o.scope === 'project' || o.taskId === t.taskId),
  );
}
export function MonitorReply({ project: p, turn: t, update }: Access & { turn: Turn }) {
  const m = t.monitor!;
  const rows = matches(p, t);
  const page = usePage(rows, 'Resultados del seguimiento', t.created + m.rule);
  const conflict = duplicate(p, t) && t.status !== 'confirmed';
  const change = (monitor: Monitor, status = t.status) =>
    update({
      ...p,
      turns: p.turns?.map((o) => (o === t ? { ...t, monitor, body: monitor.rule, status } : o)),
    });
  return (
    <article className="studio-result grid gap-3">
      <span className="text-sm text-muted">{statusText[t.status]}</span>
      <strong>
        {t.scope === 'project' ? p.name : p.tasks.find((a) => a.id === t.taskId)?.title}
      </strong>
      {t.status === 'review' ? (
        <label>
          Condición
          <select
            className="mt-1 block w-full rounded-control border border-line bg-canvas p-2"
            value={m.rule}
            onChange={(e) => change({ ...m, rule: e.target.value as Monitor['rule'] })}
          >
            <option disabled>Elige una condición</option>
            {rules.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      ) : (
        <strong>{m.rule}</strong>
      )}
      <p className="text-sm text-muted">
        Dosp consulta el programa al abrir la obra y con cada cambio. Solo muestra avisos dentro de
        Duspine. No modifica actividades.
      </p>
      {ready(m, t.status) && (
        <>
          <h3>{rows.length} por atender</h3>
          {page.controls}
          {page.items.map((a) => (
            <Link
              key={a.id}
              className="grid gap-1 border-b border-line py-2 hover:underline"
              href={'/programa#' + a.id}
            >
              <span>{a.title} →</span>
              <span className="text-sm text-muted">
                {a.owner || 'Sin responsable'} · {displayDate(a.due)}
              </span>
            </Link>
          ))}
        </>
      )}
      {conflict && <p role="alert">Ya hay un seguimiento activo con este alcance y condición.</p>}
      <div className="flex flex-wrap gap-2">
        {actions(t.status).map(({ value, label }, i) => (
          <Button
            key={value}
            disabled={value === 'confirmed' && (conflict || m.rule === 'Elige una condición')}
            variant={i ? 'secondary' : 'primary'}
            onClick={() => change(record(m, value, rows.length, 'web'), value)}
          >
            {label}
          </Button>
        ))}
      </div>
      {!!m.log.length && (
        <details>
          <summary>Historial de seguimiento · {m.log.length}</summary>
          {m.log.map((e) => (
            <p className="py-1 text-sm" key={e.at}>
              {displayDate(e.at)} · {e.device === 'web' ? 'Web' : 'Móvil'} · {statusText[e.status]}{' '}
              · {e.count} pendientes
            </p>
          ))}
        </details>
      )}
    </article>
  );
}
