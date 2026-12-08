import { Badge } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import type { ImportAction } from '../model/import-state';
import { isCritical, programEndDay, type ProgramRevision } from '../model/program';
import { formatStamp } from '../model/program-format';
import { ProgramCurve } from './program-curve';
import { ProgramGantt } from './program-gantt';
import { ProgramImport } from './program-import';
import { ProgramTable } from './program-table';

function Heading({ revision }: { revision: ProgramRevision | null }) {
  return (
    <div className="min-w-0">
      <h2 id="programa-maestro-title" className="text-base font-semibold text-ink">
        Programa maestro
      </h2>
      <p className="mt-1 text-xs text-muted">
        {revision
          ? `Revisión ${revision.revision} · ${revision.fileName} · ${formatStamp(revision.importedAt)}`
          : 'Todavía no hay programa para esta obra.'}
      </p>
    </div>
  );
}

function Legend({ revision }: { revision: ProgramRevision }) {
  const { program } = revision;
  const critical = program.activities.filter(isCritical).length;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-3 text-xs text-muted">
      <span className="inline-flex items-center gap-2">
        <span className="h-3 w-5 rounded-[4px] bg-chart-financial" aria-hidden="true" />
        Ruta crítica, sin holgura ({critical})
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="h-3 w-5 rounded-[4px] bg-chart-financial/45" aria-hidden="true" />
        Con holgura
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="h-0.5 w-5 bg-control-line" aria-hidden="true" />
        Holgura hasta el último día posible
      </span>
      <span className="numeric ml-auto font-mono text-[11px]">
        Termina el día {programEndDay(program)} de {program.calendar.totalDays}
      </span>
      {revision.check.periodSums === 'match' ? (
        <Badge tone="success">Cuadra con las sumas del archivo</Badge>
      ) : null}
      {revision.check.periodSums === 'mismatch' ? (
        <Badge tone="warning">No cuadra con las sumas del archivo</Badge>
      ) : null}
    </div>
  );
}

type ProgramCardProps = {
  revision: ProgramRevision | null;
  action: ImportAction;
  /** Today's date (ISO), for the "Hoy" line once the program has a start date. */
  today: string;
};

/** The project's master schedule from its latest uploaded revision, with the upload itself. */
export function ProgramCard({ revision, action, today }: ProgramCardProps) {
  return (
    <Card className="overflow-hidden" aria-labelledby="programa-maestro-title">
      <ProgramImport
        action={action}
        hasProgram={revision !== null}
        heading={<Heading revision={revision} />}
      />
      {revision ? (
        <>
          <Legend revision={revision} />
          <div className="overflow-x-auto border-t border-line">
            <div className="min-w-[62rem] px-4">
              <ProgramGantt program={revision.program} today={today} />
              <ProgramCurve program={revision.program} />
            </div>
          </div>
          <ProgramTable program={revision.program} />
        </>
      ) : null}
    </Card>
  );
}
