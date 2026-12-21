'use client';
import { usePage } from './window';

import { displayDate, measure, reviewState } from '@/shared/continuity/display';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Capture } from './capture';
import { Incident, Reports } from './workday-actions';
import { Library } from './library';
import { ReportPhotos } from '@/shared/continuity/report-photos';
import { Preview } from './files';
import type { FieldReport, SharedProject } from '@/shared/continuity/project';
import { Button } from '@/shared/ui/button';

import { Program } from './program';
import { ContextThreads } from './coordination';
import { Controls, Team, Overview, Inbox, type Access } from './coordination';
import { Costs, Estimate } from './costs';
const input = 'rounded-control border border-line bg-canvas px-3 py-2 text-sm focus:border-primary';
const row = 'flex flex-wrap items-center gap-3 border-b border-line py-4';
const muted = 'text-sm text-muted';
function canReview(member: Access['member'], r: FieldReport) {
  return !member || (member.role === 'reviewer' && (!member.id || member.id !== r.authorId));
}
function Review({
  report,
  change,
  member,
}: {
  member?: Access['member'];
  report: FieldReport;
  change: (r: FieldReport) => void;
}) {
  const [note, setNote] = useState('');
  function decide(status: 'Observado' | 'Aprobado') {
    const review = {
      reviewer: member?.name ?? 'Supervisión web',
      date: new Date().toISOString(),
      status,
      note: note.trim() || 'Avance verificado',
    };
    change({ ...report, reviews: [review, ...(report.reviews ?? [])] });
    setNote('');
  }
  return (
    <>
      {report.reviews?.map((r) => (
        <p key={r.date} className={muted}>
          {r.status} · {r.reviewer} · {r.note}
        </p>
      ))}
      {canReview(member, report) && report.reviews?.[0]?.status !== 'Aprobado' && (
        <div className="flex flex-wrap gap-2">
          <input
            className={input}
            placeholder="Comentario de revisión"
            aria-label={'Revisión de ' + report.title}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button variant="secondary" disabled={!note.trim()} onClick={() => decide('Observado')}>
            Observar
          </Button>
          <Button onClick={() => decide('Aprobado')}>Aprobar</Button>
        </div>
      )}
    </>
  );
}
function State({ report }: { report: FieldReport }) {
  if (report.mode === 'Incidencia') return <strong>{reviewState(report)}</strong>;
  const status = report.reviews?.[0]?.status;
  return (
    <span className="review-state" data-stage={status}>
      {status ?? 'Pendiente de revisión'}
    </span>
  );
}
function evaluateLabel(member: Access['member'], report: FieldReport) {
  return !canReview(member, report) || report.reviews?.[0]?.status === 'Aprobado'
    ? 'Ver revisión'
    : 'Revisar reporte';
}
function Records({ project, update, section, member }: Access & { section: string }) {
  const [query, search] = useState('');
  const [status, select] = useState('Todos');
  const records = project.reports
    .filter((r) =>
      [r.title, r.note, r.unit, ...r.files.map((f) => f.name)]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .filter((r) => status === 'Todos' || reviewState(r) === status)
    .sort((a, b) => b.date.localeCompare(a.date));
  const page = usePage(
    records,
    'Páginas de reportes',
    JSON.stringify([query, status]),
    (r) => r.id,
  );
  const gallery = section === 'evidencia';
  if (!project.reports.length)
    return (
      <p>
        Todavía no hay reportes.{' '}
        {member ? null : (
          <>
            <Link className="underline" href="/campo">
              Registrar avance
            </Link>
          </>
        )}
      </p>
    );
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="grow font-semibold">
          {gallery ? 'Galería de obra' : section === 'control' ? 'Cola de revisión' : 'Bitácora'} ·{' '}
          {records.length}
        </h2>
        <input
          className={input}
          type="search"
          aria-label="Buscar reportes"
          placeholder="Actividad, archivo o nota"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          className={input}
          aria-label="Estado de revisión"
          value={status}
          onChange={(e) => select(e.target.value)}
        >
          {['Todos', 'Pendiente', 'Observado', 'Aprobado', 'Abierta', 'Cerrada'].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </div>
      {page.controls}
      {!records.length && <p>No hay reportes que coincidan.</p>}
      <div className={gallery ? 'site-gallery' : 'report-feed'}>
        {page.items.map((r) => (
          <article
            tabIndex={-1}
            id={r.id}
            key={r.id}
            className="space-y-3 border-b border-line py-5"
          >
            <div className="flex flex-wrap justify-between gap-2">
              <h2 className="font-semibold">
                {r.title} · {measure(r)}
              </h2>
              <time className={muted} dateTime={r.date}>
                {displayDate(r.date)}
              </time>
            </div>
            <p>{r.note}</p>
            <p className={muted}>
              <State report={r} /> {r.authorName} ·{' '}
              {r.blocked ? 'Bloqueo registrado' : 'Sin bloqueo al registrar'}
            </p>
            <div className="report-files flex flex-wrap gap-3">
              <ReportPhotos report={r} />
              {r.files
                .filter((f) => !f.image)
                .map((f, i) => (
                  <Preview key={i} file={f} />
                ))}
            </div>
            <ContextThreads
              taskId={r.taskId}
              report={r}
              project={project}
              update={update}
              member={member}
            />
            {section === 'campo' || section === 'resumen' ? (
              <Link className="text-sm underline" href={'/resumen?vista=control#' + r.id}>
                Revisar en Control
              </Link>
            ) : r.mode === 'Incidencia' ? (
              <Incident report={r} member={member} project={project} update={update} />
            ) : (
              <details className="action-sheet">
                <summary>{evaluateLabel(member, r)}</summary>
                <Review
                  member={member}
                  report={r}
                  change={(next) =>
                    update({
                      ...project,
                      reports: project.reports.map((item) => (item === r ? next : item)),
                    })
                  }
                />
              </details>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
function toggleReminder(r: NonNullable<SharedProject['reminders']>[number]) {
  if (!r.interval || r.done) return { ...r, done: !r.done };
  const next = new Date(r.date);
  next.setUTCDate(next.getUTCDate() + r.interval);
  return { ...r, date: next.toISOString().slice(0, 10) };
}
function Assignments({ project, member }: Pick<Access, 'project' | 'member'>) {
  const today = new Date().toLocaleDateString('sv-SE');
  const own = project.tasks.filter(
    (t) =>
      !t.done && !t.blocked && ((t.due && t.due <= today) || (member && t.owner === member.name)),
  );
  return (
    <>
      {own.map((t) => (
        <Link className={row} key={t.id} href={'/programa#' + t.id}>
          {t.title} · {displayDate(t.due)} · {t.owner || 'Sin responsable'}
        </Link>
      ))}
      {member &&
        project.threads
          ?.filter((t) => t.events.some((e) => e.note.includes('@' + member.name)))
          .map((t) => (
            <Link key={t.id} className={row} href={'/resumen?vista=control#' + t.id}>
              Mención · {t.events.find((e) => e.note.includes('@' + member.name))?.note}
            </Link>
          ))}
    </>
  );
}
function Alerts({ project, update, member }: Access) {
  const reminders = project.reminders ?? [];
  return (
    <>
      {project.tasks
        .filter((t) => t.blocked)
        .map((t) => (
          <Link key={t.id} href={'/programa#' + t.id} className={row}>
            {t.title} · Bloqueada
          </Link>
        ))}
      {reminders.map((r) => (
        <label key={r.created} className={row}>
          <input
            type="checkbox"
            disabled={!!member}
            checked={r.done}
            onChange={() =>
              update({
                ...project,
                reminders: reminders.map((item) => (item === r ? toggleReminder(r) : item)),
              })
            }
          />
          {r.body}
          <span className={muted}>
            {displayDate(r.date)} {r.time}
          </span>
        </label>
      ))}
      {project.claims
        ?.filter((c) => c.status === 'En revisión')
        .map((c) => (
          <Estimate key={c.id} project={project} update={update} member={member} claim={c} />
        ))}
      <Assignments project={project} member={member} />
      <Inbox project={project} update={update} member={member} />
    </>
  );
}
const labels: Record<string, string> = {
  programa: 'Programa',
  campo: 'Campo',
  evidencia: 'Evidencia',
  alertas: 'Alertas',
  archivos: 'Archivos',
  control: 'Control',
  equipo: 'Equipo',
  costos: 'Costos',
};
function Entry({ taskId, ...props }: Access & { taskId?: string }) {
  if (props.member && props.member.role !== 'field') return null;
  return <Capture {...props} taskId={taskId} />;
}
function Header({ project, member, section }: Access & { section: string }) {
  return (
    <>
      {section !== 'programa' && (
        <header className="workday-title">
          <h1>{labels[section] ?? 'Resumen de obra'}</h1>
          <p>
            {project.tasks.length === 1 ? '1 actividad' : project.tasks.length + ' actividades'} ·{' '}
            {project.reports.length === 1 ? '1 reporte' : project.reports.length + ' reportes'}
          </p>
        </header>
      )}
      {member && (
        <p className={muted}>
          {member.name} ·{' '}
          {member.role === 'field'
            ? 'Ejecución'
            : member.role === 'reader'
              ? 'Lectura'
              : 'Revisión'}{' '}
          ·{' '}
          <Link className="underline" href="/resumen?vista=equipo">
            Cambiar perfil
          </Link>
        </p>
      )}
    </>
  );
}
export function Workday({
  section,
  taskId,
  ...props
}: Access & { section: string; taskId?: string }) {
  useEffect(() => {
    function reveal() {
      const target = document.getElementById(location.hash.slice(1));
      if (!target?.closest('.workday')) return;
      target.focus({ preventScroll: true });
      target.scrollIntoView?.({ block: 'center' });
    }
    reveal();
    window.addEventListener('hashchange', reveal);
    return () => window.removeEventListener('hashchange', reveal);
  }, [section]);
  const activities = section === 'programa';
  const records = ['campo', 'evidencia', 'control', 'resumen'].includes(section);
  return (
    <section data-view={section} className="workday mx-auto space-y-5 text-ink">
      <nav aria-label="Gestión de obra" className="paired-links">
        {['archivos', 'costos', 'control', 'equipo'].map((key) => (
          <Link
            key={key}
            aria-current={key === section ? 'page' : undefined}
            href={'/resumen?vista=' + key}
          >
            {labels[key]}
          </Link>
        ))}
      </nav>
      <Header {...props} section={section} />
      {section === 'resumen' && (
        <>
          <Overview {...props} />
          <Reports {...props} />
        </>
      )}
      {section === 'equipo' && <Team {...props} />}
      {section === 'control' && <Controls {...props} />}
      {activities && <Program {...props} readOnly={!!props.member} />}
      {section === 'campo' && <Entry {...props} taskId={taskId} />}
      {section === 'alertas' && <Alerts {...props} />}
      {section === 'archivos' && <Library {...props} readOnly={!!props.member} />}
      {section === 'costos' && <Costs {...props} />}
      {records && <Records key={section} {...props} section={section} />}
    </section>
  );
}
