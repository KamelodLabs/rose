'use client';

import Image from 'next/image';
import { Fragment, useEffect, useRef } from 'react';
import { Badge, type BadgeTone } from '@/shared/ui/badge';
import { Icon } from '@/shared/ui/icon';
import { formatMoment } from '../model/format';
import {
  dueText,
  issueCode,
  kindLabel,
  photosOf,
  priorityLabel,
  reportedAt,
  sortIssues,
  statusLabel,
  type Issue,
  type IssueStatus,
  type ReportAction,
} from '../model/issue';
import { IssueDetail, photoUrl } from './issue-detail';

const statusTone: Record<IssueStatus, BadgeTone> = {
  open: 'warning',
  attending: 'info',
  closed: 'success',
};

type Fact = { key: string; text: string; critical?: boolean };

/** The row's second line: where, what kind, how urgent, when, who and by when. */
function factsOf(issue: Issue, today: string): Fact[] {
  const due = issue.dueOn && issue.status !== 'closed' ? dueText(issue.dueOn, today) : null;
  const facts: Array<Fact | null> = [
    { key: 'place', text: issue.place },
    { key: 'kind', text: kindLabel[issue.kind] },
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
  ];
  return facts.filter((fact) => fact !== null);
}

/**
 * The facts as running text: each separator stays with the fact before it, so a line that wraps
 * never starts with one.
 */
function Facts({ facts }: { facts: Fact[] }) {
  return (
    <span className="mt-1 block text-xs leading-relaxed text-muted">
      {facts.map((fact, index) => (
        <Fragment key={fact.key}>
          {index > 0 ? ' ' : null}
          <span>
            {fact.critical ? <span aria-hidden="true" className="crit-dot" /> : null}
            {fact.text}
            {index < facts.length - 1 ? '\u00a0·' : null}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

type RowProps = { issue: Issue; today: string; change: ReportAction; fresh: boolean };

/**
 * An incidencia in the list, a row that opens in place: its first photo, its code and what
 * happened, then where, kind, priority, when, who and by when; its state beside them. The one just
 * reported lands with a run of Glacial grain and comes into view.
 */
function IssueRow({ issue, today, change, fresh }: RowProps) {
  const row = useRef<HTMLLIElement>(null);
  const [cover] = photosOf(issue);
  useEffect(() => {
    if (fresh) row.current?.scrollIntoView({ block: 'nearest' });
  }, [fresh]);
  return (
    <li ref={row} className="issue" data-fresh={fresh ? '' : undefined}>
      <details className="issue__fold">
        <summary className="issue__row">
          <span className="issue__thumb">
            {cover ? (
              <Image
                src={photoUrl(cover, cover.hasMini)}
                alt=""
                fill
                unoptimized
                sizes="48px"
                className="object-cover"
              />
            ) : (
              <Icon name="image" size={18} />
            )}
          </span>
          <span className="issue__main">
            <span className="issue__title">
              <span className="numeric mr-2 font-mono text-[11px] font-normal text-muted">
                {issueCode(issue.number)}
              </span>
              {issue.title}
            </span>
            <Facts facts={factsOf(issue, today)} />
          </span>
          <Badge
            key={issue.status}
            tone={statusTone[issue.status]}
            className="issue__state odometer"
          >
            {statusLabel[issue.status]}
          </Badge>
          <Icon name="chevron-down" size={16} className="issue__chevron" />
        </summary>
        <IssueDetail issue={issue} today={today} change={change} />
      </details>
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
 * the closed ones.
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
          <ul className="issue-list panel rounded-container border">{rows(active)}</ul>
        )}
      </section>
      {closed.length > 0 ? (
        <details className="closed-fold space-y-2">
          <summary className="list-heading closed-fold__summary">
            Cerradas · {closed.length}
            <Icon name="chevron-down" size={14} className="closed-fold__chevron" />
          </summary>
          <ul className="issue-list panel rounded-container border">{rows(closed)}</ul>
        </details>
      ) : null}
    </div>
  );
}
