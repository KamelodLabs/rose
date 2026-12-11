import Image from 'next/image';
import type { CSSProperties } from 'react';
import { formatBytes, formatDay, formatFix, formatMoment, formatPlace } from '../model/format';
import {
  eventLabel,
  type Issue,
  type IssueEvent,
  type IssuePhoto,
  type ReportAction,
} from '../model/issue';
import { IssueChanges } from './issue-changes';

/** Where a photo is served: whole, or its small copy for lists. */
export function photoUrl(photo: Pick<IssuePhoto, 'id'>, mini = false): string {
  return `/evidencia/foto/${photo.id}${mini ? '?mini=1' : ''}`;
}

/** Photos of a record, each opening whole in a new tab. */
function PhotoStrip({ photos, label }: { photos: readonly IssuePhoto[]; label: string }) {
  return (
    <ul aria-label={label} className="photo-strip">
      {photos.map((photo, index) => (
        <li key={photo.id} style={{ '--i': index } as CSSProperties}>
          <a href={photoUrl(photo)} target="_blank" rel="noreferrer" className="photo-strip__link">
            <Image
              src={photoUrl(photo, photo.hasMini)}
              alt={`${label}: ${photo.name}`}
              fill
              unoptimized
              sizes="96px"
              className="object-cover"
            />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** A fact of the incidencia; one it lacks reads muted, not as data. */
function Fact({ term, value, none }: { term: string; value: string | null; none: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-muted">{term}</dt>
      <dd className={value ? 'mt-0.5 text-sm text-ink' : 'mt-0.5 text-sm text-muted'}>
        {value ?? none}
      </dd>
    </div>
  );
}

/** Where and on what a record was made: `iPhone · Safari · 21.02130, -89.62371 · ±12 m`. */
function madeOn(event: IssueEvent): string {
  return event.fix
    ? `${event.device} · ${formatFix(event.fix)}`
    : `${event.device} · sin ubicación`;
}

/**
 * The incidencia's history, oldest first (docs/product/02-dominio.md: nothing is edited or
 * deleted, every change is a new record): each record's state, moment, note, device and place,
 * and the photos of a closing. The report's own note, its comments, heads the detail instead.
 */
function History({ events, today }: { events: readonly IssueEvent[]; today: string }) {
  return (
    <ol aria-label="Historial" className="history">
      {events.map((event, index) => (
        <li key={event.id} data-kind={event.kind} className="history__item">
          <span aria-hidden="true" className="history__mark" />
          <p className="text-xs text-ink">
            <span className="font-medium">{eventLabel[event.kind]}</span>
            <span className="text-muted"> · {formatMoment(event.capturedAt, today)}</span>
          </p>
          {event.note && index > 0 ? <p className="mt-0.5 text-sm text-ink">{event.note}</p> : null}
          <p className="mt-0.5 text-[11px] text-muted">{madeOn(event)}</p>
          {index > 0 && event.photos.length > 0 ? (
            <PhotoStrip photos={event.photos} label={`Fotos de ${eventLabel[event.kind]}`} />
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/** What each photo is, for whoever checks the evidence: its fingerprint, when and where taken. */
function PhotoData({ events, today }: { events: readonly IssueEvent[]; today: string }) {
  const photos = events.flatMap((event) => event.photos.map((photo) => ({ photo, event })));
  return (
    <details className="photo-data">
      <summary className="photo-data__summary">Datos de las fotos</summary>
      <ul className="mt-2 space-y-2">
        {photos.map(({ photo, event }) => (
          <li key={photo.id} className="text-[11px] leading-relaxed text-muted">
            <a
              href={photoUrl(photo)}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-ink underline-offset-2 hover:underline"
            >
              {photo.name}
            </a>{' '}
            · {formatBytes(photo.size)}
            {photo.takenAt ? ` · tomada ${formatMoment(photo.takenAt, today)}` : ''}
            {photo.takenWhere ? ` en ${formatPlace(photo.takenWhere)}` : ''} · recibida{' '}
            {formatMoment(event.receivedAt, today)}
            <br />
            <span className="font-mono break-all">SHA-256 {photo.sha256}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

type IssueDetailProps = { issue: Issue; today: string; change: ReportAction };

/**
 * An incidencia opened: the report's photos and comments, its facts, what can be done now, its
 * history and what each photo is.
 */
export function IssueDetail({ issue, today, change }: IssueDetailProps) {
  const [reported] = issue.events;
  return (
    <div className="issue__detail">
      {reported && reported.photos.length > 0 ? (
        <PhotoStrip photos={reported.photos} label="Fotos del reporte" />
      ) : null}
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        {reported?.note ? (
          <div className="min-w-0 sm:col-span-2 lg:col-span-4">
            <dt className="text-[11px] text-muted">Comentarios</dt>
            <dd className="mt-0.5 max-w-prose text-sm whitespace-pre-line text-ink">
              {reported.note}
            </dd>
          </div>
        ) : null}
        <Fact
          term="Actividad del programa"
          value={issue.activity ? `${issue.activity.name} · ${issue.activity.program}` : null}
          none="Sin actividad"
        />
        <Fact term="Responsable" value={issue.assignee} none="Sin responsable" />
        <Fact
          term="Fecha límite"
          value={issue.dueOn ? formatDay(issue.dueOn) : null}
          none="Sin fecha"
        />
        <Fact
          term="Reportada"
          value={reported ? formatMoment(reported.capturedAt, today) : null}
          none="Sin fecha"
        />
      </dl>
      <IssueChanges issue={issue} change={change} />
      <History events={issue.events} today={today} />
      <PhotoData events={issue.events} today={today} />
    </div>
  );
}
