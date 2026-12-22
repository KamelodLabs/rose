'use client';

import { useState } from 'react';
import { cn } from '@/shared/lib/cn';
import { stillMotion } from '@/shared/lib/motion';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { PageHeader } from '@/shared/ui/page-header';
import { usePageShortcuts } from '../hooks/use-page-shortcuts';
import { usePhotoPicks } from '../hooks/use-photo-picks';
import type { Saved } from '../hooks/use-record-form';
import { BLANK_DRAFT } from '../lib/grain-report';
import {
  countIssues,
  issueCode,
  PHOTOS_MAX,
  recentValues,
  type ActivityChoice,
  type Issue,
  type IssueCounts,
  type ReportAction,
} from '../model/issue';
import { EvidenceScene, type SceneShot } from './evidence-scene';
import { IssueList } from './issue-list';
import { IssuePanel } from './issue-panel';
import { IssueReport } from './issue-report';
import { PhotoInspectorProvider } from './photo-inspector';

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** The page's row: how many are still to solve, how many critical or late (a Racing dot), closed. */
function CountsLine({ counts }: { counts: IssueCounts }) {
  const parts = [
    { key: 'active', text: `${counts.active} por resolver`, critical: false },
    { key: 'critical', text: plural(counts.critical, 'crítica', 'críticas'), critical: true },
    { key: 'late', text: plural(counts.late, 'vencida', 'vencidas'), critical: true },
    { key: 'closed', text: plural(counts.closed, 'cerrada', 'cerradas'), critical: false },
  ].filter((part) => part.key === 'active' || !part.text.startsWith('0 '));
  return (
    <p className="flex flex-wrap items-center gap-x-1.5">
      {parts.map((part, index) => (
        <span key={part.key} className="inline-flex items-center gap-1.5">
          {index > 0 ? <span aria-hidden="true">·</span> : null}
          <span key={part.text} className="odometer inline-flex items-center">
            {part.critical ? <span aria-hidden="true" className="crit-dot" /> : null}
            {part.text}
          </span>
        </span>
      ))}
    </p>
  );
}

function ReportButton({ onClick }: { onClick: () => void }) {
  return (
    <Button size="sm" icon="viewfinder" onClick={onClick}>
      Reportar incidencia
      <kbd aria-hidden="true" className="keycap">
        N
      </kbd>
    </Button>
  );
}

type EmptyCardProps = { projectName: string; dragging: boolean; onOpen: () => void };

/**
 * The page with no incidencias yet, framed as the Programa frames its first program: its heading,
 * then a box with the scene, which plays a report from start to end over the finished obra, and
 * under it the call to report the first. Photos dragged over the page light the box and say they
 * can be dropped.
 */
function EmptyCard({ projectName, dragging, onOpen }: EmptyCardProps) {
  return (
    <Card className="evidence-card" aria-label="Sin incidencias">
      <h2 className="px-4 py-3 text-[13.5px] font-medium text-ink">
        Aún no hay incidencias en {projectName}
      </h2>
      <div
        className={cn(
          'mx-4 mb-4 overflow-hidden rounded-container border bg-raised/40 transition-colors duration-180',
          dragging ? 'border-focus' : 'border-line',
        )}
      >
        <EvidenceScene
          mode="story"
          draft={BLANK_DRAFT}
          phase="writing"
          shot={null}
          className="grain-stage"
        />
        <div className="flex flex-col gap-3 border-t border-line/60 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div aria-live="polite" className="min-w-0">
            <p key={dragging ? 'drop' : 'call'} className="odometer text-sm font-semibold text-ink">
              {dragging
                ? 'Suelta las fotos para reportar la primera con ellas.'
                : 'Repórtala con una foto, qué pasó y dónde'}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              Queda con la hora, la ubicación y el dispositivo, y con su historia hasta que se
              cierra.
            </p>
          </div>
          <ReportButton onClick={onOpen} />
        </div>
      </div>
    </Card>
  );
}

type EvidenceBoardProps = {
  initialId?: string;
  projectName: string;
  issues: Issue[];
  /** The activities of the obra's programs in force, those under way today first. */
  activities: ActivityChoice[];
  /** Today in Mexico City, `YYYY-MM-DD`. */
  today: string;
  report: ReportAction;
  change: ReportAction;
};

/** The code the next incidencia of the obra should take. */
function nextCode(issues: readonly Issue[]): string {
  return issueCode(issues.reduce((top, issue) => Math.max(top, issue.number), 0) + 1);
}

/** The detail open beside the list: which incidencia, and whether it is on its way out. */
type Panel = { id: string; leaving: boolean };

/** Which detail is open beside the list: pressing a card opens it, or closes it if it is that one. */
function usePanel(initialId?: string) {
  const [panel, setPanel] = useState<Panel | null>(
    initialId ? { id: initialId, leaving: false } : null,
  );
  const close = () => {
    if (!panel || panel.leaving) return;
    document
      .querySelector<HTMLElement>(`[data-issue="${panel.id}"]`)
      ?.focus({ preventScroll: true });
    setPanel(stillMotion() ? null : { ...panel, leaving: true });
  };
  const select = (id: string) => {
    if (panel?.id === id && !panel.leaving) close();
    else setPanel({ id, leaving: false });
  };
  return {
    panel,
    /** The incidencia whose detail is open and staying. */
    selected: panel && !panel.leaving ? panel.id : null,
    select,
    close,
    /** Takes the detail away at once: it has gone, or the report takes its place. */
    shut: () => setPanel(null),
  };
}

type DetailPanelProps = {
  detail: ReturnType<typeof usePanel>;
  issues: readonly Issue[];
  today: string;
  change: ReportAction;
};

/** The detail open beside the list, while its incidencia is on the page. */
function DetailPanel({ detail, issues, today, change }: DetailPanelProps) {
  const { panel } = detail;
  const issue = panel ? issues.find((each) => each.id === panel.id) : undefined;
  if (!panel || !issue) return null;
  return (
    <IssuePanel
      issue={issue}
      today={today}
      change={change}
      leaving={panel.leaving}
      onClose={detail.close}
      onGone={detail.shut}
    />
  );
}

/**
 * Evidencia: the obra's incidencias (DEC-031). Empty, the scene plays a report over the finished
 * obra above the call to report the first. Reporting, the obra traces what the report says and
 * shoots each photo added; saved, it seals it, and the report closes onto its row. Photos dragged
 * over the page light the report's photos; dropped or pasted, they go into the report, which
 * opens; N opens it from anywhere. A card pressed opens its detail beside the list; its chevron,
 * a glance in place. The photos open in the inspector, from the list or the detail alike.
 */
export function EvidenceBoard({
  initialId,
  projectName,
  issues,
  activities,
  today,
  report,
  change,
}: EvidenceBoardProps) {
  const [reporting, setReporting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [shot, setShot] = useState<SceneShot | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const photos = usePhotoPicks(PHOTOS_MAX);
  const detail = usePanel(initialId);
  const empty = issues.length === 0;

  const open = () => {
    detail.shut();
    setReporting(true);
  };
  const close = () => {
    photos.clear();
    setShot(null);
    setReporting(false);
  };
  const addPhotos = (files: File[]) => {
    open();
    const count = photos.add(files);
    if (count > 0) setShot((last) => ({ serial: (last?.serial ?? 0) + 1, count }));
  };
  const saved = ({ id }: Saved) => {
    close();
    setFresh(id);
  };

  usePageShortcuts({
    reporting,
    onOpen: open,
    onPhotos: addPhotos,
    onDragOver: () => setDragging(true),
    onDragEnd: () => setDragging(false),
  });

  return (
    <PhotoInspectorProvider issues={issues} today={today} change={change}>
      <div className="flex flex-col gap-6 lg:gap-8">
        <PageHeader
          title="Evidencia"
          meta={empty ? null : <CountsLine counts={countIssues(issues, today)} />}
          actions={empty || reporting ? null : <ReportButton onClick={open} />}
        />
        {reporting ? (
          <Card className="evidence-card" aria-label="Reportar incidencia">
            <IssueReport
              code={nextCode(issues)}
              photos={photos}
              onPhotos={addPhotos}
              dragging={dragging}
              shot={shot}
              activities={activities}
              recent={{
                places: recentValues(issues, (issue) => issue.place),
                assignees: recentValues(issues, (issue) => issue.assignee),
              }}
              today={today}
              report={report}
              onSaved={saved}
              onCancel={close}
            />
          </Card>
        ) : null}
        {empty && !reporting ? (
          <EmptyCard projectName={projectName} dragging={dragging} onOpen={open} />
        ) : null}
        {empty ? null : (
          <IssueList
            issues={issues}
            today={today}
            fresh={fresh}
            selected={detail.selected}
            onSelect={detail.select}
          />
        )}
      </div>
      <DetailPanel detail={detail} issues={issues} today={today} change={change} />
    </PhotoInspectorProvider>
  );
}
