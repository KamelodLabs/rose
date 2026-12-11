'use client';

import Image from 'next/image';
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { Badge, type BadgeTone } from '@/shared/ui/badge';
import { Icon } from '@/shared/ui/icon';
import { photoUrl } from '../lib/photo-url';
import { formatMoment } from '../model/format';
import {
  dueText,
  issueCode,
  kindLabel,
  notesOf,
  photosOf,
  priorityLabel,
  reportedAt,
  sortIssues,
  statusLabel,
  type Issue,
  type IssueStatus,
  type ReportAction,
} from '../model/issue';
import { IssueDetail } from './issue-detail';
import { PhotoInspectorProvider, useInspect } from './photo-inspector';

const statusTone: Record<IssueStatus, BadgeTone> = {
  open: 'warning',
  attending: 'info',
  closed: 'success',
};

type Fact = { key: string; text: string; critical?: boolean };

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** The row's line of facts: where, how urgent, when, who, by when and the notes left. */
function factsOf(issue: Issue, today: string): Fact[] {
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
 * never starts with one.
 */
function Facts({ facts }: { facts: Fact[] }) {
  return (
    <span className="issue__facts">
      {facts.map((fact, index) => (
        <Fragment key={fact.key}>
          {index > 0 ? ' ' : null}
          <span>
            {fact.critical ? <span aria-hidden="true" className="crit-dot" /> : null}
            {fact.text}
            {index < facts.length - 1 ? ' ·' : null}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/**
 * The incidencia's first photo, large, over a sheet for each other one; a press opens the
 * inspector on it. Under the pointer the photo comes nearer and the sheets fan out. While the card
 * is open its photos show large in the detail, so the cover steps `away`.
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

type RowProps = { issue: Issue; today: string; change: ReportAction; fresh: boolean };

/**
 * An incidencia in the list, a card that opens in place: its first photo, large; its code and
 * kind, what happened, then where, how urgent, when, who, by when and its notes, and the first
 * line of its comments; its state beside them. It opens growing to its detail, which rises in; the
 * one just reported lands with a run of Glacial grain and comes into view.
 */
function IssueRow({ issue, today, change, fresh }: RowProps) {
  const row = useRef<HTMLLIElement>(null);
  const foldId = useId();
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const comments = issue.events[0]?.note?.split('\n')[0];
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
      data-fresh={fresh ? '' : undefined}
    >
      <div className="issue__row">
        <Cover issue={issue} away={open} />
        <button
          type="button"
          aria-expanded={open}
          aria-controls={foldId}
          onClick={toggle}
          className="issue__toggle"
        >
          <span className="issue__main">
            <span className="issue__eyebrow">
              <span className="numeric font-mono">{issueCode(issue.number)}</span>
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
          <Icon name="chevron-down" size={18} className="issue__chevron" />
        </button>
      </div>
      <div id={foldId} className="issue__fold" data-open={open ? '' : undefined} inert={!open}>
        <div className="issue__fold-inner">
          {seen ? <IssueDetail issue={issue} today={today} change={change} /> : null}
        </div>
      </div>
    </li>
  );
}

type IssueListProps = {
  issues: readonly Issue[];
  today: string;
  change: ReportAction;
  /** The incidencia just reported, if any. */
  fresh: string | null;
};

/**
 * The obra's incidencias: those still to solve, critical first and newest first; then, folded,
 * the closed ones. Their photos open in the inspector.
 */
export function IssueList({ issues, today, change, fresh }: IssueListProps) {
  const { active, closed } = sortIssues(issues);
  const rows = (list: Issue[]) =>
    list.map((issue) => (
      <IssueRow
        key={issue.id}
        issue={issue}
        today={today}
        change={change}
        fresh={issue.id === fresh}
      />
    ));
  return (
    <PhotoInspectorProvider today={today}>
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
    </PhotoInspectorProvider>
  );
}
