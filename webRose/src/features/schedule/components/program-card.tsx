import { Badge } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { DemoAction } from '@/shared/ui/demo-action';
import type { ImportAction } from '../model/import-state';
import {
  isCritical,
  programEndDay,
  type ProgramRevision,
  type ProgramView,
} from '../model/program';
import { formatStamp } from '../model/program-format';
import { ProgramGantt } from './program-gantt';
import { ProgramImport } from './program-import';
import { ProgramTable } from './program-table';

function Heading({ revision }: { revision: ProgramRevision | null }) {
  return (
    <div className="min-w-0">
      <h2 id="programa-maestro-title" className="sr-only">
        Programa maestro
      </h2>
      <p className="text-xs text-muted">
        {revision
          ? `Revisión ${revision.revision} · ${revision.fileName} · ${formatStamp(revision.importedAt)}`
          : 'Todavía no hay programa para esta obra.'}
      </p>
    </div>
  );
}

function Status({ revision }: { revision: ProgramRevision }) {
  const { program, check } = revision;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="numeric hidden rounded-full border border-line px-2.5 py-1 font-mono text-[11px] text-ink sm:inline">
        Termina el día {programEndDay(program)} de {program.calendar.totalDays}
      </span>
      {check.periodSums === 'match' ? (
        <Badge tone="success">Cuadra con las sumas del archivo</Badge>
      ) : null}
      {check.periodSums === 'mismatch' ? (
        <Badge tone="warning">No cuadra con las sumas del archivo</Badge>
      ) : null}
    </span>
  );
}

const exportAction = (
  <DemoAction
    className="hidden sm:block"
    label="Exportar"
    icon="download"
    variant="ghost"
    message="La exportación se habilita al conectar apiRose. Esta vista no genera archivos."
  />
);

function Legend({ revision }: { revision: ProgramRevision }) {
  const critical = revision.program.activities.filter(isCritical).length;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line px-4 py-2.5 text-xs text-muted">
      <span className="inline-flex items-center gap-2">
        <span className="h-3 w-5 rounded-[4px] bg-chart-critical" aria-hidden="true" />
        Ruta crítica, sin holgura ({critical})
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="h-3 w-5 rounded-[4px] bg-chart-financial" aria-hidden="true" />
        Con holgura
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="h-0.5 w-5 bg-control-line" aria-hidden="true" />
        Holgura hasta el último día posible
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="relative h-0.5 w-5 bg-ink" aria-hidden="true">
          <span className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink" />
        </span>
        Curva S: avance programado acumulado (eje 0–100 a la derecha)
      </span>
    </div>
  );
}

type ProgramCardProps = {
  /** The obra's programs and the latest revision of the one in view. */
  view: ProgramView;
  action: ImportAction;
  /** Today's date (ISO), for the "Hoy" line once the program has a start date. */
  today: string;
};

/**
 * One of the obra's programs, from its latest uploaded revision, with the picker between them and
 * the upload. The upload starts afresh for each program in view.
 */
export function ProgramCard({ view, action, today }: ProgramCardProps) {
  const { revision } = view;
  return (
    <Card className="overflow-hidden" aria-labelledby="programa-maestro-title">
      <ProgramImport
        key={view.currentId ?? 'none'}
        action={action}
        programs={view.programs}
        currentId={view.currentId}
        heading={<Heading revision={revision} />}
        tools={
          revision ? (
            <>
              <Status revision={revision} />
              {exportAction}
            </>
          ) : null
        }
      />
      {revision ? (
        <>
          <Legend revision={revision} />
          <div className="overflow-x-auto border-t border-line">
            <div className="min-w-[67rem] px-4">
              <ProgramGantt program={revision.program} today={today} />
            </div>
          </div>
          <ProgramTable program={revision.program} />
        </>
      ) : null}
    </Card>
  );
}
