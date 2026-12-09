'use client';

import { useRef, useState, type RefObject } from 'react';
import {
  useUploadFlow,
  type FlowTarget,
  type Phase,
  type SavedUpload,
  type UploadFlow,
} from '../hooks/use-upload-flow';
import type { ImportAction, ImportState } from '../model/import-state';
import type { GrainStageHandle } from './grain-stage';
import { DetailsStep } from './details-step';
import { FileStep, FlowSteps } from './program-flow-steps';
import { ReadingStep } from './program-reading';

const ACCEPT = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const STEP_OF: Record<Phase, number> = { archivo: 0, leyendo: 0, lectura: 1, datos: 2 };

function headingOf(target: FlowTarget): string {
  if (target.kind === 'revision') return `Nueva revisión de ${target.program.name}`;
  return target.first ? 'Primer programa de la obra' : 'Nuevo programa';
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
        today={today}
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

type Direction = 'forward' | 'back';

/**
 * Which way the upload last moved: on to a later step, or back to an earlier one. Kept as state
 * adjusted while rendering, so the step that comes in knows it on its first frame.
 */
function useDirection(step: number): Direction {
  const [last, setLast] = useState<{ step: number; dir: Direction }>({ step, dir: 'forward' });
  if (last.step === step) return last.dir;
  const dir = step > last.step ? 'forward' : 'back';
  setLast({ step, dir });
  return dir;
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
 * Gantt, and the details that save it as a draft or put it in force. Each step slides in from the
 * side it is on, from the right going on and from the left going back; the file's step stays
 * mounted while the file is read, so its stage keeps going.
 */
export function ProgramFlow({ upload, target, today, onCancel, onSaved }: ProgramFlowProps) {
  const stage = useRef<GrainStageHandle>(null);
  const input = useRef<HTMLInputElement>(null);
  const flow = useUploadFlow(upload, target, onSaved, stage);
  const step = STEP_OF[flow.phase];
  const dir = useDirection(step);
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
        <p className="min-w-0 text-[13.5px] font-medium text-ink">{headingOf(target)}</p>
        <FlowSteps current={step} working={flow.phase === 'leyendo' || flow.pending} />
      </div>
      <div key={step} data-dir={dir} className="step-in">
        <FlowStep
          flow={flow}
          target={target}
          today={today}
          stage={stage}
          onPick={pick}
          onCancel={onCancel}
        />
      </div>
    </div>
  );
}
