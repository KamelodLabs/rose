'use client';
import { fields, keys, shiftText } from '@/shared/continuity/shift';
import { PhotoLibrary } from './photo-library';
import { Tracking, proposalLink } from './monitor';
import { Agenda } from './agenda';
import { usePage, useViewValue } from './window';

import { displayDate, measure, reviewState } from '@/shared/continuity/display';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Capture } from './capture';
import { Incident, Reports } from './workday-actions';
import { Library } from './library';
import { ReportPhotos } from '@/shared/continuity/report-photos';
import { Preview } from './files';
import type { FieldReport } from '@/shared/continuity/project';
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
  note,
  setNote,
  report,
  change,
  member,
}: {
  member?: Access['member'];
  report: FieldReport;
  note: string;
  setNote: (value: string) => void;
  change: (r: FieldReport) => void;
}) {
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
function Queue({ rows, active }: { rows: FieldReport[]; active?: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const list = ref.current;
    const selected = list?.querySelector('[aria-current]');
    if (!list || !selected) return;
    const bounds = list.getBoundingClientRect();
    const row = selected.getBoundingClientRect();
    if (row.top < bounds.top || row.bottom > bounds.bottom)
      list.scrollTop += row.top - bounds.top - (bounds.height - row.height) / 2;
  }, [active]);
  return (
    <nav
      ref={ref}
      className="review-queue"
      id="review-queue"
      aria-label="Reportes de Control"
      tabIndex={-1}
    >
      {rows.map((r) => (
        <a key={r.id} href={'#' + r.id} aria-current={active === r.id ? 'true' : undefined}>
          <span className="flex flex-wrap items-center justify-between gap-1">
            <strong>
              {r.title} · {measure(r)}
            </strong>
            <small>{reviewState(r)}</small>
          </span>
          <span className="line-clamp-2">{r.note}</span>
          <span className="text-xs text-muted">
            {displayDate(r.date)}
            {r.files.length > 0 ? ' · Adjuntos ' + r.files.length : ''}
          </span>
        </a>
      ))}
    </nav>
  );
}
function priority(r: FieldReport) {
  return ['Abierta', 'Pendiente', 'Observado', 'Aprobado', 'Cerrada'].indexOf(reviewState(r));
}
function orderReports(a: FieldReport, b: FieldReport, section: string) {
  return (section === 'control' ? priority(a) - priority(b) : 0) || b.date.localeCompare(a.date);
}
function photoEditor({ member, project, update }: Access, r: FieldReport) {
  if (member?.role === 'reader') return;
  return {
    author: member?.name ?? 'Supervisión web',
    save: (file: FieldReport['files'][number], marks: NonNullable<typeof file.marks>) => {
      const files = r.files.map((f) => (f === file ? { ...f, marks } : f));
      update({
        ...project,
        reports: project.reports.map((row) => (row === r ? { ...r, files } : row)),
      });
    },
  };
}
function RecordCard({
  r,
  project,
  update,
  member,
  section,
  note,
  setNote,
}: Access & { section: string; r: FieldReport; note: string; setNote: (value: string) => void }) {
  const queue = section === 'control';
  return (
    <article
      tabIndex={-1}
      id={r.id}

      className="space-y-3 border-b border-line py-5"
    >
      {queue && (
        <a
          className="review-return"
          href="#review-queue"
          onClick={(e) => {
            e.preventDefault();
            const el = document.getElementById('review-queue');
            el?.focus();
            el?.scrollIntoView?.({ block: 'start' });
          }}
        >
          ↑ Volver a la cola
        </a>
      )}
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="font-semibold">
          {r.title} · {measure(r)}
        </h2>
        <time className={muted} dateTime={r.date}>
          {displayDate(r.date)}
        </time>
      </div>
      <p>{r.note}</p>
      {r.shiftLog && (
        <dl className="grid grid-cols-2 gap-3 rounded-control bg-raised p-3 text-sm wrap-anywhere">
          {keys
            .filter((k) => r.shiftLog?.[k]?.trim())
            .map((k) => (
              <div key={k}>
                <dt className="text-xs text-muted">{fields[k]}</dt>
                <dd>{r.shiftLog?.[k]}</dd>
              </div>
            ))}
        </dl>
      )}
      <p className={muted}>
        <State report={r} /> {r.authorName} ·{' '}
        {r.blocked ? 'Bloqueada al registrar' : 'Sin bloqueo al registrar'}
      </p>
      <div className="report-files flex flex-wrap gap-3">
        <ReportPhotos report={r} editor={photoEditor({ member, project, update }, r)} />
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
        <Link className="work-reference" href={'/resumen?vista=control#' + r.id}>
          Revisar en Control
        </Link>
      ) : r.mode === 'Incidencia' ? (
        <Incident report={r} member={member} project={project} update={update} />
      ) : (
        <details className="action-sheet" open={queue}>
          <summary>{evaluateLabel(member, r)}</summary>
          <Review
            note={note}
            setNote={setNote}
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
  );
}
function presentation(section: string, page: { items: FieldReport[]; anchor: string }) {
  const gallery = section === 'evidencia';
  const queue = section === 'control';
  const current = page.items.find((r) => r.id === page.anchor) ?? page.items[0];
  return { gallery, queue, current, shown: queue && current ? [current] : page.items };
}
function Records({ project, update, section, member }: Access & { section: string }) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [query, search] = useViewValue(project.id, section + '-query', '');
  const [status, select] = useViewValue(project.id, section + '-status', 'Todos');
  const [album, setAlbum] = useViewValue(
    project.id,
    'photo-library',
    project.reports.filter((r) => r.files.some((f) => f.image)).length > 1,
  );
  const records = project.reports
    .filter((r) =>
      [r.title, r.note, r.unit, shiftText(r.shiftLog), r.authorName, ...r.files.map((f) => f.name)]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .filter((r) => status === 'Todos' || reviewState(r) === status)
    .sort((a, b) => orderReports(a, b, section));
  const page = usePage(
    records,
    'Páginas de reportes',
    JSON.stringify([query, status]),
    (r) => r.id,
  );
  const { gallery, queue, current, shown } = presentation(section, page);
  const photos = gallery && album && !page.anchor;
  const [keys, setKeys] = useState<string[]>([]);
  if (!project.reports.length) return <EmptyReports member={member} />;
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <RecordsTitle
          gallery={gallery}
          total={records.length}
          photos={photos}
          section={section}
          anchor={page.anchor}
          setAlbum={setAlbum}
        />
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
      {photos ? (
        <PhotoLibrary
          keys={keys}
          set={setKeys}
          project={project}
          records={records}
          editor={(r) => photoEditor({ member, project, update }, r)}
        />
      ) : (
        <>
          {page.controls}
          {!records.length && <p>No hay reportes que coincidan.</p>}
          <div className={queue ? 'review-desk' : gallery ? 'site-gallery' : 'report-feed'}>
            {queue && current && <Queue rows={page.items} active={current.id} />}
            {shown.map((r) => (
              <RecordCard
                key={r.id}
                project={project}
                update={update}
                member={member}
                r={r}
                section={section}
                note={drafts[r.id] ?? ''}
                setNote={(value) => setDrafts((previous) => ({ ...previous, [r.id]: value }))}
              />
            ))}
          </div>
        </>
      )}
    </>
  );
}
function Assignments({ project, member }: Pick<Access, 'project' | 'member'>) {
  const today = new Date().toLocaleDateString('sv-SE');
  const own = project.tasks
    .filter(
      (t) =>
        !t.done && !t.blocked && ((t.due && t.due <= today) || (member && t.owner === member.name)),
    )
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const page = usePage(own, 'Actividades por atender');
  return (
    <section>
      {own.length > 0 && <h2 className="font-semibold">Actividades por atender · {own.length}</h2>}
      {page.controls}
      {page.items.map((t) => (
        <Link className={row} key={t.id} href={'/programa#' + t.id}>
          <span className="grow font-medium">{t.title}</span>
          <span className="text-sm text-muted">{t.owner || 'Sin responsable'}</span>
          <span className="text-sm">
            {t.due === today ? 'Hoy' : t.due ? displayDate(t.due) : 'Sin fecha'}
          </span>
        </Link>
      ))}
    </section>
  );
}
function Decisions({ project }: Pick<Access, 'project'>) {
  const list = (project.turns ?? [])
    .filter((t) => t.kind !== 'consulta' && (t.status === 'review' || t.status === 'paused'))
    .reverse();
  const page = usePage(list, 'Propuestas de Dosp');
  if (!list.length) return null;
  return (
    <section
      aria-label="Propuestas de Dosp"
      className="rounded-xl border border-line bg-raised p-4"
    >
      <h2 className="font-semibold">Dosp · Propuestas pendientes · {list.length}</h2>
      {page.controls}
      {page.items.map((t) => (
        <Link
          key={t.created}
          className={row + ' last:border-0 last:pb-0 hover:underline'}
          href={proposalLink(t)}
        >
          <span className="grid grow gap-1">
            <strong>{t.prompt}</strong>
            <span className="text-sm text-muted">
              {isTracking(t) ? (
                t.body
              ) : t.kind === 'informe' ? (
                'Informe de obra'
              ) : t.alarm ? (
                'Aviso · ' + displayDate(t.alarm.date)
              ) : (
                <>
                  {t.original ? displayDate(t.original) : 'Sin fecha'} →{' '}
                  {t.body ? displayDate(t.body) : 'Por definir'}
                </>
              )}
            </span>
          </span>
          <span className="text-sm font-medium">
            {t.status === 'paused'
              ? 'Retomar'
              : t.monitor
                ? 'Revisar seguimiento'
                : t.kind === 'informe'
                  ? 'Preparar'
                  : t.alarm
                    ? 'Revisar aviso'
                    : 'Revisar impacto'}{' '}
            →
          </span>
        </Link>
      ))}
    </section>
  );
}
function Alerts(props: Access) {
  const { project, member } = props;
  const blocks = usePage(
    project.tasks.filter((t) => t.blocked),
    'Bloqueos',
  );
  const claims = usePage(
    project.claims?.filter((c) => c.status === 'En revisión') ?? [],
    'Estimaciones por revisar',
  );
  return (
    <div className="grid items-start gap-7 xl:grid-cols-[minmax(0,1.45fr)_minmax(21rem,1fr)]">
      <div className="min-w-0 space-y-6">
        {blocks.controls}
        {blocks.items.map((t) => (
          <Link key={t.id} href={'/programa#' + t.id} className={row}>
            {t.title} · Bloqueada
          </Link>
        ))}
        {!member && (
          <>
            <Tracking project={project} />
            <Decisions project={project} />
          </>
        )}
        {claims.controls}
        {claims.items.map((c) => (
          <Estimate key={c.id} {...props} claim={c} />
        ))}
        <section className="space-y-2">
          <Inbox {...props} />
        </section>
        <Assignments project={project} member={member} />
      </div>
      <div className="min-w-0 max-xl:order-first xl:sticky xl:top-20 xl:max-h-[calc(100dvh-7rem)] xl:overflow-auto xl:border-l xl:border-line xl:pl-6">
        <Agenda {...props} />
      </div>
    </div>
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
function recordKey(section: string, props: Access) {
  return JSON.stringify([section, props.project.id, props.member?.name]);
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
  const records = ['evidencia', 'control', 'resumen'].includes(section);
  return (
    <section data-view={section} className="workday mx-auto space-y-5 text-ink">
      <Header {...props} section={section} />
      {section === 'resumen' && (
        <>
          <Overview {...props} />
          <Reports {...props} />
        </>
      )}
      {section === 'equipo' && <Team {...props} />}
      {section === 'control' && <Controls {...props} />}
      {activities && (
        <Program
          key={taskId}
          initial={props.project.tasks.find((t) => t.id === taskId)}
          {...props}
          readOnly={!!props.member}
        />
      )}
      {section === 'campo' && (
        <FieldDesk key={recordKey(section, props)} {...props} taskId={taskId} />
      )}
      {section === 'alertas' && <Alerts key={recordKey(section, props)} {...props} />}
      {section === 'archivos' && <Library {...props} readOnly={!!props.member} />}
      {section === 'costos' && <Costs {...props} />}
      {records && <Records key={recordKey(section, props)} {...props} section={section} />}
    </section>
  );
}
function EmptyReports({ member }: Pick<Access, 'member'>) {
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
}
function RecordsTitle({
  gallery,
  photos,
  total,
  section,
  anchor,
  setAlbum,
}: {
  gallery: boolean;
  photos: boolean;
  total: number;
  section: string;
  anchor: string;
  setAlbum: (v: boolean) => void;
}) {
  return (
    <h2 className="grow font-semibold">
      {gallery ? (
        <span className="inline-flex rounded-control border border-line p-1 text-sm">
          {['Fotos', 'Reportes'].map((name, i) => (
            <button
              type="button"
              key={name}
              className="rounded-control px-4 py-2 aria-pressed:bg-ink aria-pressed:text-canvas"
              aria-pressed={photos === (i === 0)}
              onClick={() => {
                if (anchor) {
                  window.history.replaceState(
                    window.history.state,
                    '',
                    location.pathname + location.search,
                  );
                  window.dispatchEvent(new Event('hashchange'));
                }
                setAlbum(i === 0);
              }}
            >
              {name}
            </button>
          ))}
        </span>
      ) : section === 'control' ? (
        'Cola de revisión · ' + total
      ) : (
        'Bitácora · ' + total
      )}
    </h2>
  );
}

function FieldDesk({ taskId, ...props }: Access & { taskId?: string }) {
  const canLog = !props.member || props.member.role === 'field';
  return (
    <div
      className={
        canLog ? 'grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : ''
      }
    >
      {canLog && (
        <div className="min-w-0 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-7rem)] xl:overflow-auto">
          <Entry {...props} taskId={taskId} />
        </div>
      )}
      <div className="min-w-0 space-y-4">
        <Records {...props} section="campo" />
      </div>
    </div>
  );
}

function isTracking(t: { monitor?: unknown; audit?: unknown }) {
  return t.monitor || t.audit;
}
