import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '@/shared/ui/icon';
import { countLabel, issueCode, fieldMeasure } from '@/shared/lib/record-labels';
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
          Importar programa o crear actividades →
        </Link>
      )}
    </section>
  );
}
function NextWork({ work, entries }: Props) {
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
          className="ledger-row"
          href={'/campo?actividad=' + encodeURIComponent(JSON.stringify([a.program, a.name]))}
        >
          <Icon name="calendar" />
          <span>
            {a.name}
            <small>{a.critical ? 'Ruta crítica' : 'Actividad de hoy'}</small>
          </span>
          Registrar →
        </Link>
      ))}
      {!issues.length && !alerts.length && !today.length ? (
        <Link href="/campo" className="ledger-row">
          <Icon name="site" />
          <span>
            Registrar la jornada<small>No hay alertas ni actividades previstas para hoy.</small>
          </span>
          →
        </Link>
      ) : null}
    </section>
  );
}
function Recent({ entries }: { entries: RecordEntry[] }) {
  return (
    <section className="ledger">
      <div className="ledger-title">
        <h2>Últimos registros</h2>
        <Link href="/campo">Bitácora →</Link>
      </div>
      {entries.slice(0, 4).map((e) => (
        <Link
          className="ledger-row"
          href={(e.type === 'campo' ? '/campo#' : '/alertas#') + e.id}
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
          <Icon name="plus" />
          Añadir registro de campo
        </Link>
      ) : null}
    </section>
  );
}
function Context({ work }: { work: Workspace }) {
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
        <Link href="/programa">
          {countLabel(work.activities.length, 'actividad vigente', 'actividades vigentes')}
        </Link>
        <Link href="/evidencia">
          {countLabel(open.length, 'incidencia pendiente', 'incidencias pendientes')}
        </Link>
      </div>
    </>
  );
}
function hasContext(work: Workspace | null, entries: RecordEntry[]) {
  return Boolean(work?.activities.length || work?.issues.length || entries.length || work?.plan);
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
  return (
    <div className="daily">
      <div className="daily-main">
        <div className="daily-intro">
          <div className="daily-kicker">
            <span aria-hidden="true" />
            Dosp · {work ? 'Lectura de obra' : 'Inicio'}
          </div>
          {work ? (
            <Context work={work} />
          ) : (
            <>
              <h1>Tu primera obra</h1>
              <p className="daily-deck">
                Empieza con el nombre de la obra. Después, trae tu programa o registra una visita
                desde campo.
              </p>
            </>
          )}
        </div>
        {children}
        {work ? <NextWork work={work} entries={entries} /> : null}
      </div>
      <aside className="daily-side">
        {work && active ? (
          <>
            <Schedule work={work} />
            <Recent entries={entries} />
          </>
        ) : (
          <>
            <div className="daily-art">
              <Drawing />
            </div>
            <section className="ledger">
              <h2>Primeros pasos</h2>
              <Link href="/programa" className="ledger-row">
                <Icon name="gantt" />
                <span>
                  Preparar el programa<small>Desde Excel o por actividad</small>
                </span>
                →
              </Link>
              <Link href="/campo" className="ledger-row">
                <Icon name="site" />
                <span>
                  Empezar en campo<small>Registrar avances o importar del móvil</small>
                </span>
                →
              </Link>
            </section>
          </>
        )}
      </aside>
    </div>
  );
}
