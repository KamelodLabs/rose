'use client';
import { incidentStatus } from '@/features/overview';
import { fieldMeasure, issueCode } from '@/shared/lib/record-labels';
import { useLocalPlan } from '../operations/local-plan';
import { Records, activityRows, recordRows, incidentRows } from '../records';
import Link from 'next/link';
import { useEntries } from '../desk';
import type { Workspace, RecordEntry } from '../journal';

function download(work: Workspace, records: RecordEntry[]) {
  const day = new Date().toLocaleDateString('es-MX');
  const lines = [
    'Duspine / ' + work.name + ' / ' + day,
    'Programa vigente',
    ...work.activities.map(
      (a) => a.program + ' · ' + a.name + (a.underWay ? ' (programada hoy)' : ''),
    ),
    'Incidencias',
    ...work.issues.map(
      (i) =>
        issueCode(i.number) + ' · ' + i.title + ' · ' + i.place + ' · ' + incidentStatus(i.status),
    ),
    'Bitácora local',
    ...records.map(
      (r) =>
        r.at +
        ' · ' +
        r.title +
        ' · ' +
        (r.type === 'campo'
          ? fieldMeasure(r.progress)
          : r.level + ' · ' + (r.closed ? 'Resuelta' : 'Activa')) +
        ' · ' +
        r.body,
    ),
  ];
  const anchor = document.createElement('a');
  anchor.href = URL.createObjectURL(
    new Blob([lines.join('\r\n')], { type: 'text/plain;charset=utf-8' }),
  );
  anchor.download = 'Reporte - ' + work.name + '.txt';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
}

const surface = 'report-section';
export function Overview({ work: source }: { work: Workspace }) {
  const work = useLocalPlan(source);
  const records = useEntries(work.id);
  const today = work.activities.filter((a) => a.underWay);
  const issues = work.issues.filter((i) => i.status !== 'closed');
  const alerts = records.filter((r) => r.type === 'alerta' && !r.closed);
  const reports = records.filter((r) => r.type === 'campo');
  const metrics = [
    ['/programa', 'Programadas hoy', activityRows(today)],
    ['/campo', 'Registros de campo', recordRows(reports)],
    ['/evidencia', 'Incidencias pendientes', incidentRows(issues)],
    ['/alertas', 'Alertas activas', recordRows(alerts)],
  ] as const;
  return (
    <section className="work-report space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">Resumen de obra</p>
          <h1 className="font-display text-[clamp(1.6rem,3vw,2.4rem)] leading-tight tracking-tight font-semibold break-words">
            {work.name}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            onClick={() => window.print()}
            className="rounded-control border border-line bg-surface px-4 py-3 text-sm font-semibold hover:border-primary"
          >
            Imprimir o guardar PDF
          </button>
          <button
            onClick={() => download(work, records)}
            className="rounded-control bg-primary px-5 py-3 text-sm font-semibold text-on-primary hover:bg-primary-hover"
          >
            Descargar reporte
          </button>
        </div>
      </div>
      <div className="work-readings">
        {metrics.map(([href, label, rows]) => (
          <Records key={href} label={label} rows={rows} href={href} />
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className={surface}>
          <h2 className="font-display text-xl font-semibold">Programa vigente</h2>
          <p className="my-2 text-sm text-muted">Avance registrado en campo por actividad.</p>
          <ul className="divide-y divide-line">
            {work.activities.map(({ name, program, underWay }, index) => {
              const record = reports.find(
                (r) => r.progress !== undefined && r.activity === JSON.stringify([program, name]),
              );
              return (
                <li key={index} className="py-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      <Link
                        className="hover:text-primary hover:underline"
                        href={
                          '/campo?actividad=' + encodeURIComponent(JSON.stringify([program, name]))
                        }
                      >
                        {name}
                      </Link>
                    </span>
                    <span className="font-mono text-sm">
                      {record ? (
                        fieldMeasure(record.progress)
                      ) : (
                        <span className="font-sans text-xs text-muted">Sin registro</span>
                      )}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    {work.activities[index - 1]?.program !== program ? program : null}
                    {underWay ? ' · Hoy' : ''}
                  </p>
                  {record?.progress !== undefined ? (
                    <progress
                      className="mt-1 h-2 w-full accent-primary"
                      aria-label={name}
                      value={record.progress}
                      max={100}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
          <Link
            className="text-sm font-semibold text-primary underline"
            href={work.activities.length ? '/programa?plan=local#plan-local' : '/programa'}
          >
            {work.activities.length ? 'Abrir programa' : 'Cargar programa'}
          </Link>
        </section>
        <div className="space-y-4">
          <section className={surface}>
            <h2 className="font-display text-xl font-semibold">Por resolver</h2>
            {issues.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No hay incidencias abiertas.</p>
            ) : null}
            {issues.map((i) => (
              <Link
                key={i.number}
                className="mt-4 block border-t border-line pt-3 hover:text-primary"
                href={'/evidencia?incidencia=' + i.number}
              >
                <span className="block text-xs text-muted">
                  {issueCode(i.number)} · {incidentStatus(i.status)}
                </span>
                {i.title}
              </Link>
            ))}
          </section>
          <section className={surface}>
            <h2 className="font-display text-xl font-semibold">Bitácora reciente</h2>
            {records.slice(0, 5).map((r) => (
              <Link
                href={
                  r.control
                    ? '/resumen?vista=control#' + r.id
                    : '/' + (r.type === 'campo' ? 'campo' : 'alertas') + '#' + r.id
                }
                className="my-4 block break-words hover:text-primary"
                key={r.id}
              >
                <span className="block text-xs text-muted">
                  {new Date(r.at).toLocaleString('es-MX')}
                </span>
                {r.title}
              </Link>
            ))}
            <Link href="/campo" className="text-sm font-semibold text-primary underline">
              Registrar avance
            </Link>
          </section>
        </div>
      </div>
    </section>
  );
}
