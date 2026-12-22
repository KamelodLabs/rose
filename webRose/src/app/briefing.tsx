import { Records, activityRows, incidentRows } from './records';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AgentOrb } from '@/shared/ui/agent-orb';
import { Icon } from '@/shared/ui/icon';
import { countLabel, issueCode, fieldMeasure } from '@/shared/lib/record-labels';
import { useTeam } from './operations/team';
import { Drawing } from './drawing';
import type { Workspace, RecordEntry } from './journal';
import { baseline, useEditions } from './operations/local-plan';
import { calendar, end } from './operations/planning';

type Props = { work: Workspace; entries: RecordEntry[] };
function dateAt(start: string, day: number) {
  if (!start) return 'Día ' + day;
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(calendar(start, day)));
}
function todayOffset(start: string, length: number, today?: string) {
  if (!start || !today) return;
  const index = (Date.parse(today) - Date.parse(start)) / 86400000;
  if (index >= 0 && index < length) return ((index + 0.5) / length) * 100 + '%';
}
function Schedule({ work }: { work: Workspace }) {
  const { canEdit } = useTeam(work.id);
  const { data } = useEditions(work);
  const plan = data[0]?.plan ?? baseline(work);
  const length = plan.tasks.reduce((n, t) => Math.max(n, end(t)), 1);
  const mark = todayOffset(plan.start, length, work.today);
  return (
    <section className="ledger">
      <div className="ledger-title">
        <h2>Programa</h2>
        <Link href="/programa?plan=local#plan-local">Ver completo →</Link>
      </div>
      {plan.tasks.length ? (
        <>
          <div className="ledger-dates">
            <span>{dateAt(plan.start, 1)}</span>
            <span>{dateAt(plan.start, length)}</span>
          </div>
          {mark ? (
            <div className="today-axis">
              <span style={{ left: mark }}>Hoy</span>
            </div>
          ) : null}
          {plan.tasks.slice(0, 6).map((t) => (
            <Link href="/programa?plan=local#plan-local" className="ledger-row" key={t.id}>
              <span>{t.name}</span>
              <small>{t.durationDays} d</small>
              <div className="ledger-track">
                {mark ? <span className="today-pin" style={{ left: mark }} /> : null}
                <div
                  style={{
                    marginLeft: ((t.startDay - 1) * 100) / length + '%',
                    width: (t.durationDays * 100) / length + '%',
                  }}
                />
              </div>
            </Link>
          ))}
        </>
      ) : (
        <Link href="/programa" className="ledger-row">
          {canEdit ? 'Importar programa o crear actividades →' : 'Consultar programa →'}
        </Link>
      )}
    </section>
  );
}
function NextWork({ work, entries }: Props) {
  const { canEdit } = useTeam(work.id);
  const issues = work.issues.filter((i) => i.status !== 'closed');
  const alerts = entries.filter((e) => e.type === 'alerta' && !e.closed);
  const today = work.activities.filter((a) => a.underWay);
  return (
    <section className="ledger">
      <div className="ledger-title">
        <h2>Prioridades</h2>
        <Link href="/resumen">Ver resumen →</Link>
      </div>
      {issues.slice(0, 3).map((i) => (
        <Link key={i.number} className="ledger-row" href={'/evidencia?incidencia=' + i.number}>
          <strong className="text-warning">{issueCode(i.number)}</strong>
          <span>
            {i.title}
            <small>{i.place}</small>
          </span>
          <Icon name="viewfinder" size={18} />
        </Link>
      ))}
      {alerts.slice(0, 2).map((a) => (
        <Link
          className="ledger-row"
          key={a.id}
          href={a.control ? '/resumen?vista=control#' + a.id : '/alertas#' + a.id}
        >
          <Icon name="bell" />
          <span>
            {a.title}
            <small>{a.level}</small>
          </span>
          →
        </Link>
      ))}
      {today.slice(0, 3).map((a, i) => (
        <Link
          key={i}
          aria-label={a.name + ' · ' + (canEdit ? 'Registrar avance' : 'Consultar registros')}
          className="ledger-row"
          href={'/campo?actividad=' + encodeURIComponent(JSON.stringify([a.program, a.name]))}
        >
          <Icon name="calendar" />
          <span>
            {a.name}
            <small>{a.critical ? 'Ruta crítica' : 'Actividad de hoy'}</small>
          </span>
          {canEdit ? 'Registrar →' : 'Consultar →'}
        </Link>
      ))}
      {!issues.length && !alerts.length && !today.length ? (
        <Link href="/campo" className="ledger-row">
          <Icon name="site" />
          <span>
            {canEdit ? 'Registrar la jornada' : 'Consultar la bitácora'}
            <small>No hay alertas ni actividades previstas para hoy.</small>
          </span>
          →
        </Link>
      ) : null}
    </section>
  );
}
function Recent({ entries, canEdit }: { entries: RecordEntry[]; canEdit: boolean }) {
  return (
    <section className="ledger">
      <div className="ledger-title">
        <h2>Últimos registros</h2>
        <Link href="/campo">Bitácora →</Link>
      </div>
      {entries.slice(0, 4).map((e) => (
        <Link
          className="ledger-row"
          href={
            e.control
              ? '/resumen?vista=control#' + e.id
              : (e.type === 'campo' ? '/campo#' : '/alertas#') + e.id
          }
          key={e.id}
        >
          <span>
            {e.title}
            <small>{new Date(e.at).toLocaleDateString('es-MX')}</small>
          </span>
          <strong>{e.type === 'campo' ? fieldMeasure(e.progress) : e.level}</strong>
        </Link>
      ))}
      {!entries.length ? (
        <Link className="ledger-row" href="/campo">
          <Icon name={canEdit ? 'plus' : 'site'} />
          {canEdit ? 'Añadir registro de campo' : 'Consultar registros de campo'}
        </Link>
      ) : null}
    </section>
  );
}
export function Context({ work }: { work: Workspace }) {
  const open = work.issues.filter((i) => i.status !== 'closed');
  const today = work.activities.filter((a) => a.underWay);
  return (
    <>
      <h1>{work.name}</h1>
      <p className="daily-deck">
        {open.length
          ? 'Revisa las incidencias antes de avanzar.'
          : today.length
            ? 'Hoy hay trabajo programado en ' + today[0]?.name + '.'
            : '¿Qué necesitas organizar hoy?'}
      </p>
      <div className="daily-facts">
        <Records label="Actividades vigentes" href="/programa" rows={activityRows(work.activities)}>
          {countLabel(work.activities.length, 'actividad vigente', 'actividades vigentes')}
        </Records>
        <Records label="Incidencias pendientes" href="/evidencia" rows={incidentRows(open)}>
          {countLabel(open.length, 'incidencia pendiente', 'incidencias pendientes')}
        </Records>
      </div>
    </>
  );
}
function hasContext(work: Workspace | null, entries: RecordEntry[]) {
  return Boolean(work?.activities.length || work?.issues.length || entries.length || work?.plan);
}
function FirstSteps({ canEdit }: { canEdit: boolean }) {
  return (
    <section className="ledger">
      <h2>Primeros pasos</h2>
      <Link href="/programa" className="ledger-row">
        <Icon name="gantt" />
        <span>
          {canEdit ? 'Preparar el programa' : 'Consultar programa'}
          <small>{canEdit ? 'Desde Excel o por actividad' : 'Actividades y fechas'}</small>
        </span>
        →
      </Link>
      <Link href="/campo" className="ledger-row">
        <Icon name="site" />
        <span>
          {canEdit ? 'Empezar en campo' : 'Consultar bitácora'}
          <small>
            {canEdit ? 'Registrar avances o importar del móvil' : 'Registros de la jornada'}
          </small>
        </span>
        →
      </Link>
    </section>
  );
}
export function Briefing({
  work,
  entries,
  children,
}: {
  work: Workspace | null;
  entries: RecordEntry[];
  children: ReactNode;
}) {
  const active = hasContext(work, entries);
  const { canEdit } = useTeam(work?.id ?? '');
  return (
    <div className="daily">
      <div className="daily-main">
        {!work && (
          <div className="daily-intro">
            <AgentOrb size={132} halo={1.55} label="Dosp" />
            <h1>Tu primera obra</h1>
            <p className="daily-deck">
              Empieza con el nombre de la obra. Después, trae tu programa o registra una visita
              desde campo.
            </p>
          </div>
        )}
        {children}
        {work ? <NextWork work={work} entries={entries} /> : null}
      </div>
      <aside className="daily-side">
        {work && active ? (
          <>
            <Schedule work={work} />
            <Recent entries={entries} canEdit={canEdit} />
          </>
        ) : (
          <>
            <div className="daily-art">
              <Drawing />
            </div>
            <FirstSteps canEdit={canEdit} />
          </>
        )}
      </aside>
    </div>
  );
}
