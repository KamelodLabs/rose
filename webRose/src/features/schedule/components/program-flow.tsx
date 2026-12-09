'use client';

import { useRef, type RefObject } from 'react';
import {
  useUploadFlow,
  type FlowTarget,
  type Phase,
  type SavedUpload,
  type UploadFlow,
} from '../hooks/use-upload-flow';
import type { ImportAction, ImportState } from '../model/import-state';
import type { GrainStageHandle } from './grain-stage';
import { DetailsStep, FileStep, FlowSteps, ReadingStep } from './program-flow-steps';

const ACCEPT = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const STEP_OF: Record<Phase, number> = { archivo: 0, leyendo: 0, lectura: 1, datos: 2 };

function headingOf(target: FlowTarget): { title: string; note: string | null } {
  if (target.kind === 'revision') {
    return { title: `Nueva revisión de ${target.program.name}`, note: null };
  }
  return target.first
    ? { title: 'Primer programa de la obra', note: 'Todavía no hay programa para esta obra.' }
    : { title: 'Nuevo programa', note: null };
}

function dropTitle(target: FlowTarget): string {
  if (target.kind === 'revision') return 'Arrastra aquí el Excel de la nueva revisión';
  return target.first
    ? 'Arrastra aquí el Excel del programa de obra'
    : 'Arrastra aquí el Excel del nuevo programa';
}

/** What the drop area says while a file is read, and once it is, while its bars settle. */
function fileStatus(flow: UploadFlow): string | null {
  if (flow.phase !== 'leyendo' || !flow.file) return null;
  if (!flow.answered) return `Leyendo ${flow.file.name}…`;
  const { state }: { state: ImportState } = flow;
  return state.status === 'preview' ? `${state.preview.activities} actividades leídas` : null;
}

/** The revision a new upload makes of the program in view, and its number. */
function revisingOf(target: FlowTarget) {
  if (target.kind !== 'revision') return null;
  return {
    name: target.program.name,
    revision: target.replacesDraft ?? target.program.revision + 1,
    replacesDraft: target.replacesDraft !== null,
  };
}

type StepProps = {
  flow: UploadFlow;
  target: FlowTarget;
  today: string;
  stage: RefObject<GrainStageHandle | null>;
  /** Opens the file picker. */
  onPick: () => void;
  onCancel: (() => void) | null;
};

/** The step the upload is at; the drop area stays mounted while the file is read. */
function FlowStep({ flow, target, today, stage, onPick, onCancel }: StepProps) {
  const { phase, preview, file, state } = flow;
  if (phase === 'lectura' && preview) {
    return (
      <ReadingStep
        preview={preview}
        today={today}
        onNext={() => flow.setPhase('datos')}
        onAnother={() => {
          flow.setPhase('archivo');
          onPick();
        }}
        onCancel={onCancel}
      />
    );
  }
  if (phase === 'datos' && preview && file) {
    return (
      <DetailsStep
        revising={revisingOf(target)}
        preview={preview}
        values={flow.values}
        onDetails={flow.edit}
        pending={flow.pending}
        error={flow.answered && state.status === 'error' ? state.message : null}
        onSave={flow.save}
        onBack={() => flow.setPhase('lectura')}
      />
    );
  }
  return (
    <FileStep
      title={dropTitle(target)}
      status={fileStatus(flow)}
      error={flow.readError}
      stage={stage}
      settleTo={flow.settleTo}
      onSettled={() => flow.setPhase('lectura')}
      onFile={flow.choose}
      onPick={onPick}
      onCancel={onCancel}
    />
  );
}

type ProgramFlowProps = {
  upload: ImportAction;
  target: FlowTarget;
  today: string;
  /** Leaves the upload; `null` when there is nothing to go back to (the obra's first program). */
  onCancel: (() => void) | null;
  onSaved: (saved: SavedUpload) => void;
};

/**
 * Creating a program or a revision in three steps (DEC-028): the file, its reading drawn as the
 * Gantt, and the details that save it as a draft or put it in force.
 */
export function ProgramFlow({ upload, target, today, onCancel, onSaved }: ProgramFlowProps) {
  const stage = useRef<GrainStageHandle>(null);
  const input = useRef<HTMLInputElement>(null);
  const flow = useUploadFlow(upload, target, onSaved, stage);
  const heading = headingOf(target);
  const pick = () => input.current?.click();
  return (
    <div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-label="Archivo del programa de obra"
        onChange={(event) => {
          flow.choose(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-[13.5px] font-medium text-ink">{heading.title}</p>
          {heading.note ? <p className="text-xs text-muted">{heading.note}</p> : null}
        </div>
        <FlowSteps current={STEP_OF[flow.phase]} />
      </div>
      <FlowStep
        flow={flow}
        target={target}
        today={today}
        stage={stage}
        onPick={pick}
        onCancel={onCancel}
      />
    </div>
  );
}
