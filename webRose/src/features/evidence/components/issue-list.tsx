'use client';

import Image from 'next/image';
import { useEffect, useId, useRef, useState } from 'react';
import { Badge } from '@/shared/ui/badge';
import { Icon } from '@/shared/ui/icon';
import { photoUrl } from '../lib/photo-url';
import {
  issueCode,
  kindLabel,
  photosOf,
  sortIssues,
  statusLabel,
  type Issue,
} from '../model/issue';
import { Facts, factsOf, plural, statusTone } from './issue-parts';
import { IssuePeek } from './issue-peek';
import { useInspect } from './photo-inspector';

/**
 * The incidencia's first photo, large, over a sheet for each other one; a press opens the
 * inspector on it. Under the pointer the photo comes nearer and the sheets fan out. While the card
 * shows its glance its photos show large in it, so the cover steps `away`.
 */
function Cover({ issue, away }: { issue: Issue; away: boolean }) {
  const inspect = useInspect();
  const photos = photosOf(issue);
  const [cover] = photos;
  if (!cover) {
    return (
      <span className="issue__cover" data-none="" inert={away}>
        <span className="issue__cover-photo">
          <Icon name="image" size={20} />
        </span>
      </span>
    );
  }
  return (
    <button
      type="button"
      data-photo={cover.id}
      data-count={Math.min(photos.length, 3)}
      aria-label={`Ver ${plural(photos.length, 'foto', 'fotos')} de ${issueCode(issue.number)}`}
      onClick={(event) => inspect(issue, cover.id, event.currentTarget)}
      inert={away}
      className="issue__cover"
    >
      <span className="issue__cover-photo">
        <Image src={photoUrl(cover, true)} alt="" fill unoptimized sizes="128px" />
      </span>
      {photos.length > 1 ? (
        <span aria-hidden="true" className="issue__count numeric">
          <Icon name="camera" size={12} />
          {photos.length}
        </span>
      ) : null}
    </button>
  );
}

type RowProps = {
  issue: Issue;
  today: string;
  fresh: boolean;
  /** Whether its detail is open beside the list. */
  selected: boolean;
  onSelect: (id: string) => void;
};

/**
 * An incidencia in the list, a card: its first photo, large; its code and kind, what happened,
 * then where, how urgent, when, who, by when and its notes, and the first line of its comments;
 * its state beside them. Pressing it opens its detail beside the list, and the card stays lit while
 * it is open; its chevron gives a glance in place instead, growing the card to it while it rises
 * in, to go through the list without leaving it. The one just reported lands with a run of Glacial
 * grain and comes into view.
 */
function IssueRow({ issue, today, fresh, selected, onSelect }: RowProps) {
  const row = useRef<HTMLLIElement>(null);
  const foldId = useId();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const comments = issue.events[0]?.note?.split('\n')[0];
  const code = issueCode(issue.number);
  useEffect(() => {
    if (fresh) row.current?.scrollIntoView({ block: 'nearest' });
  }, [fresh]);
  const toggle = () => {
    setSeen(true);
    setOpen((now) => !now);
  };
  return (
    <li
      ref={row}
      className="issue panel rounded-container border"
      data-open={open ? '' : undefined}
      data-selected={selected ? '' : undefined}
      data-fresh={fresh ? '' : undefined}
    >
      <div className="issue__row">
        <Cover issue={issue} away={open} />
        <button
          type="button"
          data-issue={issue.id}
          aria-current={selected ? 'true' : undefined}
          onClick={() => onSelect(issue.id)}
          className="issue__toggle"
        >
          <span className="issue__main">
            <span className="issue__eyebrow">
              <span className="numeric font-mono">{code}</span>
              <span aria-hidden="true">·</span>
              <span>{kindLabel[issue.kind]}</span>
            </span>
            <span className="issue__title">{issue.title}</span>
            <Facts facts={factsOf(issue, today)} />
            {comments ? <span className="issue__excerpt">{comments}</span> : null}
          </span>
          <Badge
            key={issue.status}
            tone={statusTone[issue.status]}
            className="issue__state odometer"
          >
            {statusLabel[issue.status]}
          </Badge>
        </button>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={foldId}
          aria-label={`Vistazo a ${code}`}
          onClick={toggle}
          className="issue__peek"
        >
          <Icon name="chevron-down" size={18} className="issue__chevron" />
        </button>
      </div>
      <div id={foldId} className="issue__fold" data-open={open ? '' : undefined} inert={!open}>
        <div className="issue__fold-inner">
          {seen ? (
            <IssuePeek issue={issue} today={today} onOpen={() => onSelect(issue.id)} />
          ) : null}
        </div>
      </div>
    </li>
  );
}

type IssueListProps = {
  issues: readonly Issue[];
  today: string;
  /** The incidencia just reported, if any. */
  fresh: string | null;
  /** The incidencia whose detail is open beside the list, if any. */
  selected: string | null;
  onSelect: (id: string) => void;
};

/**
 * The obra's incidencias: those still to solve, critical first and newest first; then, folded,
 * the closed ones.
 */
export function IssueList({ issues, today, fresh, selected, onSelect }: IssueListProps) {
  const { active, closed } = sortIssues(issues);
  const rows = (list: Issue[]) =>
    list.map((issue) => (
      <IssueRow
        key={issue.id}
        issue={issue}
        today={today}
        fresh={issue.id === fresh}
        selected={issue.id === selected}
        onSelect={onSelect}
      />
    ));
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="por-resolver" className="space-y-2">
        <h2 id="por-resolver" className="list-heading">
          Por resolver
        </h2>
        {active.length === 0 ? (
          <p className="panel rounded-container border px-4 py-3 text-sm text-muted">
            Nada por resolver: todas las incidencias de esta obra están cerradas.
          </p>
        ) : (
          <ul className="issue-list">{rows(active)}</ul>
        )}
      </section>
      {closed.length > 0 ? (
        <details className="closed-fold space-y-2">
          <summary className="list-heading closed-fold__summary">
            Cerradas · {closed.length}
            <Icon name="chevron-down" size={14} className="closed-fold__chevron" />
          </summary>
          <ul className="issue-list">{rows(closed)}</ul>
        </details>
      ) : null}
    </div>
  );
}
