'use client';

import { useEffect, useId, useRef, type AnimationEvent } from 'react';
import { Badge } from '@/shared/ui/badge';
import { Icon } from '@/shared/ui/icon';
import { issueCode, kindLabel, statusLabel, type Issue, type ReportAction } from '../model/issue';
import { IssueDetail } from './issue-detail';
import { Facts, factsOf, statusTone } from './issue-parts';

type IssuePanelProps = {
  issue: Issue;
  today: string;
  change: ReportAction;
  /** It is on its way out: it slides off, then tells it is gone. */
  leaving: boolean;
  onClose: () => void;
  onGone: () => void;
};

/** Closes the panel on Esc, unless the key was meant for something inside it or over it, as the inspector. */
function useEscape(onClose: () => void) {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest('dialog')) return;
      if (document.querySelector('dialog[open]')) return;
      latest.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/**
 * An incidencia's detail beside the list (DESIGN.md 4.5), opened by pressing its card, while its
 * chevron only gives a glance in place: its head (code and kind, what happened, its facts and its
 * state) stays while the rest scrolls under it: photos and their marks, comments, properties, what
 * can be done, notes and history. It slides in from the right and out to it; pressing another card
 * swaps what it shows, which rises in. Its button or Esc closes it. On a phone it takes the screen.
 */
export function IssuePanel({ issue, today, change, leaving, onClose, onGone }: IssuePanelProps) {
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEscape(onClose);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [issue.id]);
  const gone = (event: AnimationEvent<HTMLElement>) => {
    if (leaving && event.target === event.currentTarget) onGone();
  };
  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      className="issue-panel panel"
      data-leaving={leaving ? '' : undefined}
      data-photo-scope=""
      onAnimationEnd={gone}
    >
      <header className="issue-panel__head">
        <div key={issue.id} className="issue-panel__heading">
          <p className="issue__eyebrow">
            <span className="numeric font-mono">{issueCode(issue.number)}</span>
            <span aria-hidden="true">·</span>
            <span>{kindLabel[issue.kind]}</span>
          </p>
          <h2 id={titleId} ref={heading} tabIndex={-1} className="issue-panel__title">
            <span className="sr-only">{issueCode(issue.number)}:</span> {issue.title}
          </h2>
          <Facts facts={factsOf(issue, today)} />
        </div>
        <Badge
          key={issue.status}
          tone={statusTone[issue.status]}
          className="issue-panel__state odometer"
        >
          {statusLabel[issue.status]}
        </Badge>
        <button
          type="button"
          aria-label="Cerrar detalle"
          onClick={onClose}
          className="issue-panel__close"
        >
          <Icon name="x" size={18} />
        </button>
      </header>
      <div key={issue.id} className="issue-panel__body">
        <IssueDetail issue={issue} today={today} change={change} />
      </div>
    </aside>
  );
}
