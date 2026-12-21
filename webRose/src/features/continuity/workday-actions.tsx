import { ReportPhotos } from '@/shared/continuity/report-photos';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button } from '@/shared/ui/button';
import {
  issueStatus,
  proofOptions,
  advance,
  period,
  correctPeriod,
  revisable,
  reviewPeriod,
  steps,
  impact,
  type Digest,
} from '@/shared/continuity/workday';
import type { FieldReport } from '@/shared/continuity/project';
import { displayDate } from '@/shared/continuity/display';
import { input, line, type Access } from './coordination';

function actor(member: Access['member']) {
  return {
    author: member?.name ?? 'Supervisión web',
    authorId: member ? (member.id ?? 'legacy:' + member.name) : 'personal-web',
    role: member?.role,
  };
}
const labels = {
  Revisar: 'Revisar y asignar',
  Atender: 'Enviar a verificación',
  Verificar: 'Verificar solución',
  Cerrar: 'Cerrar incidencia',
  Reabrir: 'Reabrir incidencia',
};
function Assignment({ project, report }: Access & { report: FieldReport }) {
  const task = project.tasks.find((t) => t.id === report.taskId)!;
  return (
    <>
      <label className="grid gap-1 text-sm">
        Responsable
        <input
          name="owner"
          className={input}
          list={'people-' + report.id}
          defaultValue={task.owner || report.authorName}
          required
          pattern=".*\S.*"
        />
      </label>
      <datalist id={'people-' + report.id}>
        {project.members?.map((m) => (
          <option key={m.name}>{m.name}</option>
        ))}
      </datalist>
      <label className="grid gap-1 text-sm">
        Prioridad
        <select
          className={input}
          name="priority"
          defaultValue={report.issue?.blocks ? 'Alta' : 'Media'}
        >
          <option>Alta</option>
          <option>Media</option>
          <option>Baja</option>
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        Vencimiento
        <input name="due" className={input} type="date" defaultValue={task.due} required />
      </label>
    </>
  );
}
function Proof({
  project,
  report,
  source,
}: Pick<Access, 'project'> & { report: FieldReport; source?: string }) {
  const [selected, choose] = useState('');
  const options = proofOptions(project, report);
  const row = options.find((r) => r.id === (source ?? selected));
  if (source && !row) return <p>Evidencia no disponible</p>;
  if (!options.length)
    return <p>Registra una foto o PDF de esta actividad en Campo para vincularlo.</p>;
  return (
    <div className="grid w-full min-w-0 gap-2 text-sm">
      {!source && (
        <label className="grid gap-1">
          Evidencia de la solución
          <select
            className={input + ' min-w-0 max-w-full'}
            value={selected}
            name="proof"
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Solo descripción</option>
            {options.map((r) => (
              <option key={r.id} value={r.id}>
                {displayDate(r.date)} · {r.authorName} · {r.note || r.files[0]?.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {row && (
        <>
          <ReportPhotos report={row} compact />
          {source && (
            <Link className="work-reference" href={'/evidencia#' + row.id}>
              Ver evidencia · {row.authorName} · {displayDate(row.date)}
            </Link>
          )}
        </>
      )}
    </div>
  );
}
export function Incident(props: Access & { report: FieldReport }) {
  const { project, update, member, report } = props;
  const person = actor(member);
  const [action] = steps(report, person);
  const [delay, set] = useState(1);
  const events = report.issue?.events ?? [];
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!action) return;
    const data = new FormData(e.currentTarget);
    update(
      advance(project, report.id, action, {
        ...person,
        reason: String(data.get('reason')).trim(),
        evidenceId: data.get('proof')?.toString() || undefined,
        owner: data.get('owner')?.toString(),
        priority: data.get('priority') as 'Alta' | 'Media' | 'Baja',
        due: data.get('due')?.toString(),
      }),
    );
  }
  return (
    <section className="space-y-3 border-l-2 border-line pl-4">
      <h3 className="font-semibold">Incidencia · {issueStatus(events.at(-1)?.step)}</h3>
      {events.map((e, i) => (
        <div key={i}>
          <p className="text-xs text-muted">
            {displayDate(e.date)} · {e.author} · {issueStatus(e.step)}
          </p>
          <p>{e.reason}</p>
          {e.evidenceId && <Proof project={project} report={report} source={e.evidenceId} />}
          {e.owner && (
            <p className="text-sm">
              {e.owner} · Prioridad {e.priority} · {displayDate(e.due)}
            </p>
          )}
        </div>
      ))}
      <details className="text-sm">
        <summary className="cursor-pointer py-2">
          Dosp · {events.at(-1)?.step === 'Cerrar' ? 'Simular retraso' : 'Impacto en el programa'}
        </summary>
        <label>
          Días de retraso{' '}
          <select className={input} value={delay} onChange={(e) => set(Number(e.target.value))}>
            {[1, 2, 3, 5, 7, 14, 30].map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </label>
        <p className="mt-2">
          {impact(
            project.tasks,
            project.tasks.find((t) => t.id === report.taskId)!,
            delay + ' días',
          )}
        </p>
      </details>
      {action && (
        <form key={action} className={line} onSubmit={submit}>
          {action === 'Atender' && <Proof project={project} report={report} />}
          {action === 'Revisar' && <Assignment {...props} />}
          <input
            name="reason"
            className={input + ' grow'}
            required
            pattern=".*\S.*"
            aria-label="Motivo o acción"
            placeholder="Describe el motivo o la acción"
          />
          <Button type="submit">{labels[action]}</Button>
        </form>
      )}
    </section>
  );
}
function Correction({ project, member, update, digest }: Access & { digest: Digest }) {
  const [note, set] = useState('');
  if ((member && member.role !== 'reviewer') || !revisable(project, digest)) return null;
  return (
    <div className="grid gap-3 rounded-control border border-line bg-canvas p-4">
      <label className="grid gap-2 font-semibold">
        ¿Cómo se atendió la devolución?
        <textarea
          className={input}
          value={note}
          onChange={(e) => set(e.target.value)}
          placeholder="Explica la corrección o aclara los registros del período"
        />
      </label>
      <p className="text-sm text-muted">
        Se incluirán los registros actuales del período. La versión devuelta se conservará.
      </p>
      <Button
        disabled={!note.trim()}
        onClick={() =>
          update(correctPeriod(project, digest.id, { ...actor(member), reason: note }))
        }
      >
        Crear versión corregida
      </Button>
    </div>
  );
}
function Version({ project, member, update, digest }: Access & { digest: Digest }) {
  const [reason, set] = useState('');
  function decide(status: 'Aprobado' | 'Devuelto') {
    update(reviewPeriod(project, digest.id, status, { ...actor(member), reason: reason.trim() }));
  }
  return (
    <details className="border-b border-line py-3" id={digest.id}>
      <summary className="cursor-pointer font-semibold">
        Informe · v{digest.version} · {displayDate(digest.from)}
        {digest.from !== digest.to && ' – ' + displayDate(digest.to)} ·{' '}
        {digest.decision?.status ?? 'En revisión'}
      </summary>
      <p className="py-2 text-sm text-muted">
        {project.name} · {displayDate(digest.created)} · {digest.lines.length} registros
      </p>
      {digest.correction && (
        <div className="my-3 border-l-2 border-line pl-3">
          <a className="work-reference" href={'#' + digest.correction.source}>
            Corrección de v{digest.correction.version} · {digest.correction.author}
          </a>
          <p>{digest.correction.note}</p>
        </div>
      )}
      {digest.lines.map((l) => (
        <Link className={line + ' hover:bg-raised'} key={l.source} href={'/evidencia#' + l.source}>
          <span className="text-xs text-muted">{displayDate(l.date)}</span>
          <strong>{l.title}</strong>
          <span>{l.text}</span>
          <span className="text-sm underline">Ver fuente</span>
        </Link>
      ))}
      {digest.decision ? (
        <p className="py-3">
          {displayDate(digest.decision.date)} · {digest.decision.author} · {digest.decision.reason}
        </p>
      ) : (
        (!member || member.role === 'reviewer') && (
          <div className={line}>
            <input
              aria-label="Revisión del informe"
              className={input + ' grow'}
              placeholder="Motivo de la decisión"
              value={reason}
              onChange={(e) => set(e.target.value)}
            />
            <Button disabled={!reason.trim()} onClick={() => decide('Aprobado')}>
              Aprobar informe
            </Button>
            <Button
              variant="secondary"
              disabled={!reason.trim()}
              onClick={() => decide('Devuelto')}
            >
              Devolver
            </Button>
          </div>
        )
      )}
      <Correction project={project} member={member} update={update} digest={digest} />
    </details>
  );
}
export function Reports(props: Access) {
  const { project, update, member } = props;
  const dates = project.reports.map((r) => r.date.slice(0, 10)).sort();
  const [error, tell] = useState('');
  function generate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const next = period(project, String(data.get('from')), String(data.get('to')));
    if (next === project) {
      tell('No hay registros para este período. Revisa las fechas.');
      return;
    }
    tell('');
    update(next);
  }
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">Informes de obra</h2>
      {(!member || member.role === 'reviewer') && (
        <form onSubmit={generate} className={line} key={dates[0]}>
          <label className="grid gap-1 text-sm">
            Desde
            <input className={input} type="date" required name="from" defaultValue={dates[0]} />
          </label>
          <label className="grid gap-1 text-sm">
            Hasta
            <input className={input} type="date" required name="to" defaultValue={dates.at(-1)} />
          </label>
          <Button type="submit" disabled={!dates.length}>
            Generar informe
          </Button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
      {project.digests?.map((d) => (
        <Version key={d.id} digest={d} {...props} />
      ))}
    </section>
  );
}
