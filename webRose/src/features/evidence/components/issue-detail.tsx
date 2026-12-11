'use client';

import { stillMotion } from '@/shared/lib/motion';
import { formatMadeOn, formatMoment } from '../model/format';
import {
  changesOf,
  eventLabel,
  photosOf,
  type Issue,
  type MarkedNote,
  type ReportAction,
} from '../model/issue';
import { IssueChanges } from './issue-changes';
import { noteAnchor, IssueNotes } from './issue-notes';
import { IssueProps, Lead, PhotoTiles } from './issue-parts';
import { MarkedPhotos } from './marked-photos';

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

/** A note brought into view from its mark's pin, ringed in Glacial for a moment so the eye finds it. */
function showNote(marked: MarkedNote) {
  const note = document.getElementById(noteAnchor(marked.note.id));
  if (!note) return;
  const still = stillMotion();
  note.scrollIntoView?.({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  const card = note.querySelector<HTMLElement>('.note__card');
  if (still || typeof card?.animate !== 'function') return;
  card.animate(
    [
      { boxShadow: '0 0 0 2px rgb(156 198 224 / 0.75)' },
      { boxShadow: '0 0 0 6px rgb(156 198 224 / 0)' },
    ],
    { duration: 1200, delay: 320, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' },
  );
}

type IssueDetailProps = { issue: Issue; today: string; change: ReportAction };

/**
 * An incidencia whole, as the detail beside the list shows it (issue-panel.tsx): its photos large
 * with the marks left on them, its comments, its properties, what can be done now, its notes and
 * its history.
 */
export function IssueDetail({ issue, today, change }: IssueDetailProps) {
  const [reported] = issue.events;
  return (
    <div className="issue-detail">
      {photosOf(issue).length > 0 ? <MarkedPhotos issue={issue} onPin={showNote} /> : null}
      <Lead note={reported?.note} />
      <IssueProps issue={issue} today={today} />
      <IssueChanges issue={issue} change={change} />
      <IssueNotes issue={issue} change={change} today={today} />
      <History issue={issue} today={today} />
    </div>
  );
}
