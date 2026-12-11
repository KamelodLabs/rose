'use client';

import Image from 'next/image';
import type { CSSProperties } from 'react';
import { Icon, type IconName } from '@/shared/ui/icon';
import { photoUrl } from '../lib/photo-url';
import { formatDay, formatMadeOn, formatMoment } from '../model/format';
import {
  changesOf,
  eventLabel,
  type Issue,
  type IssuePhoto,
  type ReportAction,
} from '../model/issue';
import { IssueChanges } from './issue-changes';
import { IssueNotes } from './issue-notes';
import { useInspect } from './photo-inspector';

type TilesProps = {
  issue: Issue;
  photos: readonly IssuePhoto[];
  label: string;
  /** Large for the report's, small for a closing's in the history. */
  size: 'large' | 'small';
};

/**
 * Photos of a record, each a tile that opens the inspector on it; under the pointer a viewfinder
 * snaps round the photo as it comes a little nearer.
 */
function PhotoTiles({ issue, photos, label, size }: TilesProps) {
  const inspect = useInspect();
  return (
    <ul aria-label={label} className="photo-tiles" data-size={size}>
      {photos.map((photo, index) => (
        <li key={photo.id} style={{ '--i': index } as CSSProperties}>
          <button
            type="button"
            data-photo={photo.id}
            aria-label={`Ver ${photo.name}`}
            onClick={(event) => inspect(issue, photo.id, event.currentTarget)}
            className="photo-tile"
          >
            <Image
              src={photoUrl(photo, true)}
              alt=""
              fill
              unoptimized
              sizes={size === 'large' ? '(min-width: 40rem) 240px, 45vw' : '96px'}
              className="photo-tile__img"
            />
            <span aria-hidden="true" className="photo-tile__frame" />
          </button>
        </li>
      ))}
    </ul>
  );
}

type PropertyProps = { icon: IconName; term: string; value: string | null; none: string };

/** A property of the incidencia, as a page's in Notion: its glyph and name, then its value. */
function Property({ icon, term, value, none }: PropertyProps) {
  return (
    <div className="prop">
      <dt className="prop__term">
        <Icon name={icon} size={14} />
        {term}
      </dt>
      <dd className="prop__value" data-none={value ? undefined : ''}>
        {value ?? none}
      </dd>
    </div>
  );
}

/**
 * The incidencia's history, oldest first (docs/product/02-dominio.md: nothing is edited or
 * deleted, every change is a new record): each change's state, moment, note, device and place, and
 * the photos of a closing. The report's own note, its comments, heads the detail instead, and the
 * notes left on it go in Notas.
 */
function History({ issue, today }: { issue: Issue; today: string }) {
  return (
    <section aria-labelledby={`historial-${issue.id}`} className="issue-history">
      <h3 id={`historial-${issue.id}`} className="issue-section-heading">
        Historial
      </h3>
      <ol aria-label="Historial" className="history">
        {changesOf(issue.events).map((event, index) => (
          <li key={event.id} data-kind={event.kind} className="history__item">
            <span aria-hidden="true" className="history__mark" />
            <p className="text-xs text-ink">
              <span className="font-medium">{eventLabel[event.kind]}</span>
              <span className="text-muted"> · {formatMoment(event.capturedAt, today)}</span>
            </p>
            {event.note && index > 0 ? (
              <p className="mt-0.5 text-sm text-ink">{event.note}</p>
            ) : null}
            <p className="mt-0.5 text-[11px] text-muted">{formatMadeOn(event)}</p>
            {index > 0 && event.photos.length > 0 ? (
              <PhotoTiles
                issue={issue}
                photos={event.photos}
                label={`Fotos de ${eventLabel[event.kind]}`}
                size="small"
              />
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}

type IssueDetailProps = { issue: Issue; today: string; change: ReportAction };

/**
 * An incidencia opened, laid out like a page: the report's photos, large, each opening the
 * inspector (which holds what each photo is); its comments; its properties; what can be done now;
 * then its notes beside its history.
 */
export function IssueDetail({ issue, today, change }: IssueDetailProps) {
  const [reported] = issue.events;
  return (
    <div className="issue__detail">
      {reported && reported.photos.length > 0 ? (
        <PhotoTiles issue={issue} photos={reported.photos} label="Fotos del reporte" size="large" />
      ) : null}
      {reported?.note ? (
        <p className="issue__lead">
          <span className="sr-only">Comentarios: </span>
          {reported.note}
        </p>
      ) : null}
      <dl className="props">
        <Property
          icon="gantt"
          term="Actividad"
          value={issue.activity ? `${issue.activity.name} · ${issue.activity.program}` : null}
          none="Sin actividad"
        />
        <Property icon="user" term="Responsable" value={issue.assignee} none="Sin responsable" />
        <Property
          icon="calendar"
          term="Fecha límite"
          value={issue.dueOn ? formatDay(issue.dueOn) : null}
          none="Sin fecha"
        />
        <Property
          icon="clock"
          term="Reportada"
          value={reported ? formatMoment(reported.capturedAt, today) : null}
          none="Sin fecha"
        />
      </dl>
      <IssueChanges issue={issue} change={change} />
      <div className="issue__columns">
        <IssueNotes issue={issue} change={change} today={today} />
        <History issue={issue} today={today} />
      </div>
    </div>
  );
}
