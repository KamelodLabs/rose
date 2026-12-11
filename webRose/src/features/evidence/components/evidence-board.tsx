'use client';

import { useRef, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { PageHeader } from '@/shared/ui/page-header';
import { usePageShortcuts } from '../hooks/use-page-shortcuts';
import { usePhotoPicks } from '../hooks/use-photo-picks';
import type { Saved } from '../hooks/use-record-form';
import {
  countIssues,
  PHOTOS_MAX,
  recentValues,
  type ActivityChoice,
  type Issue,
  type IssueCounts,
  type ReportAction,
} from '../model/issue';
import { EvidenceScene, type EvidenceSceneHandle, type SceneShot } from './evidence-scene';
import { IssueList } from './issue-list';
import { IssueReport } from './issue-report';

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

function ReportButton({ onClick, size }: { onClick: () => void; size: 'sm' | 'md' }) {
  return (
    <Button size={size} icon="viewfinder" onClick={onClick}>
      Reportar incidencia
      <kbd aria-hidden="true" className="keycap">
        N
      </kbd>
    </Button>
  );
}

type EvidenceBoardProps = {
  projectName: string;
  issues: Issue[];
  /** The activities of the obra's programs in force, those under way today first. */
  activities: ActivityChoice[];
  /** Today in Mexico City, `YYYY-MM-DD`. */
  today: string;
  report: ReportAction;
  change: ReportAction;
};

/**
 * Evidencia: the obra's incidencias (DEC-031). Empty, the viewfinder works over the half-built
 * obra above the call to report the first; reporting, it waits on its crack and shoots each photo
 * added, which flies down into the report's roll. Photos dragged over the page bring it after the
 * pointer; dropped or pasted, they go into the report, which opens; N opens it from anywhere.
 */
export function EvidenceBoard({
  projectName,
  issues,
  activities,
  today,
  report,
  change,
}: EvidenceBoardProps) {
  const [reporting, setReporting] = useState(false);
  const [shot, setShot] = useState<SceneShot | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const photos = usePhotoPicks(PHOTOS_MAX);
  const scene = useRef<EvidenceSceneHandle>(null);
  const empty = issues.length === 0;

  const open = () => setReporting(true);
  const close = () => {
    photos.clear();
    setShot(null);
    setReporting(false);
  };
  const addPhotos = (files: File[]) => {
    setReporting(true);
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
    onAim: (x, y) => scene.current?.aim(x, y),
    onRelease: () => scene.current?.release(),
  });

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <PageHeader
        title="Evidencia"
        meta={empty ? null : <CountsLine counts={countIssues(issues, today)} />}
        actions={empty || reporting ? null : <ReportButton size="sm" onClick={open} />}
      />
      {reporting || empty ? (
        <Card
          className="evidence-card"
          aria-label={reporting ? 'Reportar incidencia' : 'Sin incidencias'}
        >
          <EvidenceScene
            ref={scene}
            mode={reporting ? 'capture' : 'story'}
            shot={shot}
            className="evidence-card__scene"
          />
          {reporting ? (
            <IssueReport
              photos={photos}
              onPhotos={addPhotos}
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
          ) : (
            <div className="evidence-card__empty">
              <h2 className="text-base font-semibold text-ink">
                Aún no hay incidencias en {projectName}
              </h2>
              <p className="max-w-[62ch] text-sm text-muted">
                Repórtala con una foto, qué pasó y dónde: queda con la hora, la ubicación y el
                dispositivo, y con su historia hasta que se cierra.
              </p>
              <ReportButton size="md" onClick={open} />
            </div>
          )}
        </Card>
      ) : null}
      {empty ? null : <IssueList issues={issues} today={today} change={change} fresh={fresh} />}
    </div>
  );
}
