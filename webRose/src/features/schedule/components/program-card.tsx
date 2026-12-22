import { RevisionReview } from './revision-review';
import { Card } from '@/shared/ui/card';
import type { ChangeAction } from '../model/change-state';
import type { ImportAction } from '../model/import-state';
import {
  isCritical,
  programEndDay,
  type ProgramRevision,
  type ProgramView,
  type RevisionSummary,
} from '../model/program';
import { dayDate, formatDate } from '../model/program-format';
import { ProgramGantt } from './program-gantt';
import { ProgramHistory } from './program-history';
import { WorkingToday } from './working-today';
import { ProgramWorkspace } from './program-workspace';

/**
 * When the revision in view ends, and in how many days: its date once it has a start date. Said as
 * a reading in plain figures, not boxed, so it is not taken for a button beside the ones it sits by.
 */
function Status({ revision }: { revision: ProgramRevision }) {
  const { program } = revision;
  const end = programEndDay(program);
  const { startsOn } = program.calendar;
  const date = startsOn ? formatDate(dayDate(startsOn, end).toISOString().slice(0, 10)) : null;
  return (
    <span className="numeric mr-1 hidden font-mono text-[11px] text-muted sm:inline">
      {date ? `Termina el ${date} · ${end} días` : `Termina el día ${end}`}
    </span>
  );
}

/** What each mark of the Gantt is, in a word or two; the row's details are under the pointer. */
function Legend({ revision }: { revision: ProgramRevision }) {
  const critical = revision.program.activities.filter(isCritical).length;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-2.5 text-xs text-muted">
      <span className="inline-flex items-center gap-2">
        <span className="h-3 w-5 rounded-[4px] bg-chart-critical" aria-hidden="true" />
        Ruta crítica ({critical})
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="h-3 w-5 rounded-[4px] bg-chart-financial" aria-hidden="true" />
        Con holgura
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="h-0.5 w-5 bg-control-line" aria-hidden="true" />
        Holgura
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="relative h-0.5 w-5 bg-ink" aria-hidden="true">
          <span className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink" />
        </span>
        Curva S, avance programado
      </span>
    </div>
  );
}

/** The revision without its activities: what the card's client parts need to know of it. */
function summaryOf(revision: ProgramRevision): RevisionSummary {
  return {
    revision: revision.revision,
    status: revision.status,
    fileName: revision.fileName,
    importedAt: revision.importedAt,
    startsOn: revision.startsOn,
    activatedAt: revision.activatedAt,
    reason: revision.reason,
    check: revision.check,
  };
}

type ProgramCardProps = {
  projectId?: string;
  /** The obra's programs and the revision in view of one of them. */
  view: ProgramView;
  /** Reads and saves an upload (DEC-028). */
  upload: ImportAction;
  /** Activates, discards, deletes or closes (DEC-027). */
  change: ChangeAction;
  /** Today's date (ISO), for the "Hoy" line once the program has a start date. */
  today: string;
};

/**
 * One of the obra's programs at one of its revisions, with the picker between programs, what the
 * revision allows, and the upload, which starts afresh for each revision in view.
 */
export function ProgramCard({ view, upload, change, today, projectId }: ProgramCardProps) {
  const { revision } = view;
  return (
    <Card className="overflow-hidden" aria-labelledby="programa-maestro-title">
      <h2 id="programa-maestro-title" className="sr-only">
        Programa maestro
      </h2>
      <ProgramWorkspace
        head={{
          programs: view.programs,
          currentId: view.currentId,
          revisions: view.revisions,
          inView: revision ? summaryOf(revision) : null,
        }}
        upload={upload}
        change={change}
        today={today}
        status={revision ? <Status revision={revision} /> : null}
      >
        {revision && view.currentId ? (
          <>
            <p className="px-4 py-2 text-sm text-muted">
              Línea base importada · R{revision.revision}
            </p>
            <Legend revision={revision} />
            <div
              role="region"
              aria-label="Cronograma desplazable"
              tabIndex={0}
              className="overflow-x-auto border-t border-line focus-visible:outline-focus"
            >
              <div className="min-w-[67rem] px-4">
                <ProgramGantt program={revision.program} today={today} />
              </div>
            </div>
            <RevisionReview
              key={view.currentId + ':' + revision.revision}
              scope={view.currentId + ':' + revision.revision}
              current={revision.program}
              previous={view.previous}
            />
            <WorkingToday
              scope={projectId + '/' + view.currentId + ':' + revision.revision}
              source={revision.program}
              today={today}
            />
            <ProgramHistory
              programId={view.currentId}
              revisions={view.revisions}
              inView={revision.revision}
            />
          </>
        ) : null}
      </ProgramWorkspace>
    </Card>
  );
}
