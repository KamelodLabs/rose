import { ReportPhotos } from '@/shared/continuity/report-photos';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button } from '@/shared/ui/button';
import {
  issueStatus,
  proofOptions,
  advance,
  period,
  previewLines,
  narrative,
  correctPeriod,
  revisable,
  reviewPeriod,
  steps,
  impact,
  type Digest,
} from '@/shared/continuity/workday';
import { combinedNotes, reportRange } from '@/shared/continuity/report-range';
import { usePage } from './window';
import type { Turn, FieldReport } from '@/shared/continuity/project';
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
      {digest.summary && (
        <div className="my-3 rounded-control bg-raised p-3 text-sm">
          <strong>Estado de los registros al corte</strong>
          <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{digest.summary}</p>
        </div>
      )}
      <Button variant="secondary" onClick={() => downloadReport(project.name, digest)}>
        Descargar informe
      </Button>
      {digest.correction && (
        <div className="my-3 border-l-2 border-line pl-3">
          <a className="work-reference" href={'#' + digest.correction.source}>
            Corrección de v{digest.correction.version} · {digest.correction.author}
          </a>
          <p>{digest.correction.note}</p>
        </div>
      )}
      <Sources lines={digest.lines} />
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

function downloadReport(name: string, d: Digest) {
  const href = URL.createObjectURL(
    new Blob([documentText(name, d)], { type: 'text/plain;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = href;
  link.download = 'informe-' + d.to + '-v' + d.version + '.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}
function documentText(name: string, d: Digest) {
  const status = d.decision;
  return [
    name,
    'Informe · v' + d.version,
    d.from + ' – ' + d.to,
    status?.status ?? 'En revisión',
    status && [status.author, status.date, status.reason].join(' · '),
    d.correction?.note,
    d.summary && 'Estado de los registros al corte',
    d.summary,
    ...d.lines.map((l) => [l.date, l.title, l.text, 'Registro ' + l.source].join(' · ')),
  ]
    .filter(Boolean)
    .join('\n');
}
function Sources({ lines }: { lines: Digest['lines'] }) {
  const page = usePage(lines, 'Fuentes del informe', lines[0]?.source);
  return (
    <>
      {page.controls}
      {page.items.map((l) => (
        <Link
          className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-line py-3 hover:bg-raised"
          key={l.source}
          href={'/evidencia#' + l.source}
        >
          <div className="grid gap-1">
            <span className="text-xs text-muted">{displayDate(l.date)}</span>
            <strong>{l.title}</strong>
            <span className="text-sm wrap-anywhere">{l.text}</span>
          </div>
          <span className="text-sm underline">Ver fuente</span>
        </Link>
      ))}
    </>
  );
}
export function Reports(props: Access) {
  const { project, member } = props;
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">Informes de obra</h2>
      {(!member || member.role === 'reviewer') && <ReportBuilder {...props} />}
      {project.digests?.map((d) => (
        <Version key={d.id} digest={d} {...props} />
      ))}
    </section>
  );
}
export function ReportReply({ turn, ...props }: Access & { turn: Turn }) {
  const digest = props.project.digests?.find((d) => d.request === turn.created);
  if (digest) return <Version digest={digest} {...props} />;
  if (turn.status === 'canceled') return <p>Informe descartado</p>;
  return (
    <article className="studio-result space-y-3">
      <strong>Preparar informe</strong>
      <ReportBuilder key={turn.created} turn={turn} {...props} />
    </article>
  );
}
function initialRange(project: Access['project'], turn?: Turn) {
  if (turn?.reportDraft) return turn.reportDraft;
  const dates = project.reports.map((r) => r.date.slice(0, 10)).sort();
  const base = turn?.original || new Date().toLocaleDateString('sv-SE');
  return turn
    ? reportRange(turn.prompt, base)
    : { from: dates[0] ?? base, to: dates.at(-1) ?? base };
}
function reportTask(turn?: Turn) {
  if (turn?.reportDraft) return turn.reportDraft.focusTask ?? '';
  return turn?.scope === 'task' ? turn.taskId : '';
}
function validRange(from: string, to: string) {
  return !!from && !!to && from <= to;
}
function draftStamp(turn?: Turn) {
  return turn?.reportDraft?.at;
}
function ReportFields({
  project,
  selection,
  controls,
}: {
  project: Access['project'];
  selection: { from: string; to: string; task: string };
  controls: {
    start: (v: string) => void;
    end: (v: string) => void;
    pick: (v: string) => void;
    preview: (v: undefined) => void;
  };
}) {
  const { from, to, task } = selection;
  const { start, end, pick, preview } = controls;
  return (
    <div className={line}>
      <label className="grid gap-1">
        Desde
        <input
          className={input}
          type="date"
          value={from}
          onChange={(e) => {
            start(e.target.value);
            preview(undefined);
          }}
        />
      </label>
      <label className="grid gap-1">
        Hasta
        <input
          className={input}
          type="date"
          value={to}
          onChange={(e) => {
            end(e.target.value);
            preview(undefined);
          }}
        />
      </label>
      <label className="grid min-w-0 gap-1">
        Alcance
        <select
          className={input}
          aria-label="Alcance"
          value={task}
          onChange={(e) => {
            pick(e.target.value);
            preview(undefined);
          }}
        >
          <option value="">Toda la obra</option>
          {project.tasks.map((t) => (
            <option value={t.id} key={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
function Conflict({
  turn,
  local,
  restore,
}: {
  turn?: Turn;
  local: string;
  restore: (text: string) => void;
}) {
  const draft = turn?.reportDraft;
  if (!draft) return <p role="alert">El borrador ya no está disponible.</p>;
  const combined = combinedNotes(draft.summary, local);
  return (
    <section
      role="alert"
      className="grid min-w-0 gap-3 rounded-control border border-line bg-raised p-4"
    >
      <strong>El borrador cambió en otro dispositivo</strong>
      <p>
        Al retomar se usarán las fuentes del {displayDate(draft.from)} al {displayDate(draft.to)}.
        Revisa la síntesis antes de guardar.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <strong>Última versión</strong>
          <p className="whitespace-pre-wrap wrap-anywhere">{draft.summary}</p>
        </div>
        <div>
          <strong>Tu edición</strong>
          <p className="whitespace-pre-wrap wrap-anywhere">{local}</p>
        </div>
      </div>
      {combined && <Button onClick={() => restore(combined)}>Conservar ambas notas</Button>}
      <Button variant="secondary" onClick={() => restore(draft.summary)}>
        Cargar última versión
      </Button>
    </section>
  );
}
function ReportBuilder({ project, update, turn }: Access & { turn?: Turn }) {
  const [initial] = useState(() => initialRange(project, turn));
  const [from, start] = useState(initial.from);
  const [to, end] = useState(initial.to);
  const [task, pick] = useState(() => reportTask(turn));
  const [summary, set] = useState(() => turn?.reportDraft?.summary ?? '');
  const [edited, mark] = useState(() => !!turn?.reportDraft);
  const [stamp, accept] = useState(() => turn?.reportDraft?.at);
  const stale = stamp !== draftStamp(turn);
  const [snapshot, preview] = useState<Digest['lines']>();
  const [error, warn] = useState('');
  const [saved, remember] = useState('');
  function review() {
    const lines = previewLines(project, from, to, task);
    warn(
      lines.length ? '' : 'No hay registros para este período. Revisa las fechas y la actividad.',
    );
    if (!edited) set(narrative(project, lines));
    preview(lines.length ? lines : undefined);
    remember('');
  }
  function pause() {
    if (!turn || stale) return;
    const at = new Date().toISOString();
    const reportDraft = { from, to, focusTask: task || undefined, summary, at };
    update({
      ...project,
      turns: project.turns?.map((t) => (t === turn ? { ...t, reportDraft, status: 'paused' } : t)),
    });
    accept(at);
    remember('Borrador guardado en Dosp. Puedes retomarlo desde Alertas.');
  }
  function restore(text: string) {
    const draft = turn?.reportDraft;
    if (!draft) return;
    accept(draft.at);
    start(draft.from);
    end(draft.to);
    pick(draft.focusTask ?? '');
    set(text);
    mark(true);
    preview(undefined);
    remember('');
    warn('');
  }
  function submit() {
    if (!snapshot || stale) return;
    const next = period(project, from, to, {
      focusTask: task || undefined,
      lines: snapshot,
      summary,
      request: turn?.created,
    });
    if (next === project) {
      warn('Las fuentes cambiaron. Vuelve a preparar la vista previa.');
      preview(undefined);
      return;
    }
    const digest = next.digests![0]!;
    const turns = next.turns?.map((t) =>
      t === turn
        ? {
            ...t,
            reportDraft: undefined,
            status: 'done' as const,
            body: 'Informe · v' + digest.version,
          }
        : t,
    );
    update({ ...next, turns });
    mark(false);
    remember('Informe v' + digest.version + ' en revisión');
    set('');
    preview(undefined);
  }
  return (
    <div className="grid min-w-0 gap-3 text-sm">
      <ReportFields
        project={project}
        selection={{ from, to, task }}
        controls={{ start, end, pick, preview }}
      />
      {turn && (
        <p>Se incluyen los registros disponibles a la fecha. No se proyectan avances futuros.</p>
      )}
      {error && <p role="alert">{error}</p>}
      {saved && <p role="status">{saved}</p>}
      {stale && <Conflict turn={turn} local={summary} restore={restore} />}
      {snapshot ? (
        <>
          <strong>{snapshot.length} registros · Vista previa</strong>
          <label className="grid gap-1">
            Síntesis del informe
            <textarea
              className={input}
              rows={3}
              maxLength={8000}
              value={summary}
              onChange={(e) => {
                mark(true);
                set(e.target.value);
              }}
              placeholder="Decisiones, riesgos y próximos pasos"
            />
          </label>
          {turn && (
            <Button variant="secondary" disabled={stale} onClick={pause}>
              Guardar borrador en Dosp
            </Button>
          )}
          <Sources lines={snapshot} />
          <Button disabled={stale} onClick={submit}>
            Enviar a revisión
          </Button>
          <Button variant="secondary" onClick={() => preview(undefined)}>
            Volver al periodo
          </Button>
        </>
      ) : (
        <Button disabled={!validRange(from, to)} onClick={review}>
          Vista previa del informe
        </Button>
      )}
      {turn && (
        <Button
          variant="secondary"
          disabled={stale}
          onClick={() =>
            update({
              ...project,
              turns: project.turns?.map((t) => (t === turn ? { ...t, status: 'canceled' } : t)),
            })
          }
        >
          Descartar propuesta
        </Button>
      )}
    </div>
  );
}
