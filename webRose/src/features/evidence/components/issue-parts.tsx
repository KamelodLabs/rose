'use client';

import Image from 'next/image';
import { Fragment, type CSSProperties } from 'react';
import type { BadgeTone } from '@/shared/ui/badge';
import { Icon, type IconName } from '@/shared/ui/icon';
import { photoUrl } from '../lib/photo-url';
import { formatDay, formatMoment } from '../model/format';
import {
  dueText,
  marksOf,
  notesOf,
  priorityLabel,
  reportedAt,
  type Issue,
  type IssuePhoto,
  type IssueStatus,
} from '../model/issue';
import { useInspect } from './photo-inspector';
import { MarkLayer } from './photo-marks';

/**
 * What the list's cards, their glance and the detail beside the list show alike: an incidencia's
 * facts in a line, its state's tone, its comments, its properties and its photos as tiles, each
 * with the marks left on it.
 */

export const statusTone: Record<IssueStatus, BadgeTone> = {
  open: 'warning',
  attending: 'info',
  closed: 'success',
};

type Fact = { key: string; text: string; critical?: boolean };

export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** The facts of an incidencia: where, how urgent, when, who, by when and the notes left. */
export function factsOf(issue: Issue, today: string): Fact[] {
  const due = issue.dueOn && issue.status !== 'closed' ? dueText(issue.dueOn, today) : null;
  const notes = notesOf(issue.events).length;
  const facts: Array<Fact | null> = [
    { key: 'place', text: issue.place },
    issue.priority === 'normal'
      ? null
      : {
          key: 'priority',
          text: priorityLabel[issue.priority],
          critical: issue.priority === 'critical',
        },
    { key: 'when', text: formatMoment(reportedAt(issue), today) },
    issue.assignee ? { key: 'assignee', text: issue.assignee } : null,
    due ? { key: 'due', text: due.text, critical: due.late } : null,
    notes > 0 ? { key: 'notes', text: plural(notes, 'nota', 'notas') } : null,
  ];
  return facts.filter((fact) => fact !== null);
}

/**
 * The facts as running text: each separator stays with the fact before it, so a line that wraps
 * never starts with one. Critical ones carry a Racing dot.
 */
export function Facts({ facts }: { facts: Fact[] }) {
  return (
    <span className="issue__facts">
      {facts.map((fact, index) => (
        <Fragment key={fact.key}>
          {index > 0 ? ' ' : null}
          <span>
            {fact.critical ? <span aria-hidden="true" className="crit-dot" /> : null}
            {fact.text}
            {index < facts.length - 1 ? ' ·' : null}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/** The report's comments, heading what is shown of the incidencia. */
export function Lead({ note }: { note: string | null | undefined }) {
  if (!note) return null;
  return (
    <p className="issue__lead">
      <span className="sr-only">Comentarios: </span>
      {note}
    </p>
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

/** The incidencia's properties: the activity it affects, who answers for it, by when, since when. */
export function IssueProps({ issue, today }: { issue: Issue; today: string }) {
  const [reported] = issue.events;
  return (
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
  );
}

type TilesProps = {
  issue: Issue;
  photos: readonly IssuePhoto[];
  label: string;
  /** Large for the report's, small for a closing's in the history. */
  size: 'large' | 'small';
};

/**
 * Photos of a record, each a tile that opens the inspector on it, with the marks left on it and
 * how many; under the pointer a viewfinder snaps round the photo as it comes a little nearer.
 */
export function PhotoTiles({ issue, photos, label, size }: TilesProps) {
  const inspect = useInspect();
  const marks = marksOf(issue);
  return (
    <ul aria-label={label} className="photo-tiles" data-size={size}>
      {photos.map((photo, index) => {
        const here = marks.filter((marked) => marked.mark.photoId === photo.id);
        const [first] = here;
        return (
          <li key={photo.id} style={{ '--i': index } as CSSProperties}>
            <button
              type="button"
              data-photo={photo.id}
              aria-label={`Ver ${photo.name}${first ? `, ${plural(here.length, 'marca', 'marcas')}` : ''}`}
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
              {first ? <MarkLayer marks={here} aspect={first.mark.aspect} fit="cover" /> : null}
              {first && size === 'large' ? (
                <span aria-hidden="true" className="photo-tile__marks numeric">
                  <Icon name="brush" size={12} />
                  {here.length}
                </span>
              ) : null}
              <span aria-hidden="true" className="photo-tile__frame" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
