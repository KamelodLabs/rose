'use client';

import { Button } from '@/shared/ui/button';
import { marksOf, notesOf, type Issue } from '../model/issue';
import { IssueProps, Lead, PhotoTiles } from './issue-parts';
import { NoteCard } from './issue-notes';

type IssuePeekProps = { issue: Issue; today: string; onOpen: () => void };

/**
 * A glance at an incidencia from its card, to go through the list without leaving it: the
 * report's photos with the marks left on them, its comments, its properties and the last note left
 * on it; then the way into its detail, which opens beside the list with all of it.
 */
export function IssuePeek({ issue, today, onOpen }: IssuePeekProps) {
  const [reported] = issue.events;
  const last = notesOf(issue.events).at(-1);
  const marked = last ? (marksOf(issue).find((each) => each.note.id === last.id) ?? null) : null;
  return (
    <div className="issue__detail issue-peek">
      {reported && reported.photos.length > 0 ? (
        <PhotoTiles issue={issue} photos={reported.photos} label="Fotos del reporte" size="large" />
      ) : null}
      <Lead note={reported?.note} />
      <IssueProps issue={issue} today={today} />
      {last ? (
        <ol aria-label="Última nota" className="notes issue-peek__note">
          <NoteCard issue={issue} note={last} marked={marked} today={today} last />
        </ol>
      ) : null}
      <div className="issue-peek__foot">
        <Button size="sm" variant="secondary" icon="panel" onClick={onOpen}>
          Abrir detalle
        </Button>
      </div>
    </div>
  );
}
