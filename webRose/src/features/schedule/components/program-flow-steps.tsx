'use client';

import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { cn } from '@/shared/lib/cn';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import type { StageRow } from '../lib/grain-gantt';
import {
  PROGRAM_NAME_MAX,
  REASON_MAX,
  type DetailValues,
  type ImportIntent,
  type ImportPreview,
  type InForceComparison,
  type UploadDetails,
} from '../model/import-state';
import type { ActivityChange } from '../model/program-changes';
import { formatDays } from '../model/program-format';
import { GrainStage, type GrainStageHandle } from './grain-stage';

const STEPS = ['Archivo', 'Lectura', 'Datos'] as const;

function stepState(index: number, current: number): 'done' | 'current' | 'next' {
  if (index < current) return 'done';
  return index === current ? 'current' : 'next';
}

const STEP_TONE = {
  done: 'border-transparent bg-info-bg text-info',
  current: 'border-ink text-ink',
  next: 'border-line text-muted',
} as const;

/**
 * Where the upload is: 1 file, 2 reading, 3 details (DEC-028). A step done draws its check and
 * fills the line to the next; the step reached pops in (globals.css, `.flow-step`).
 */
export function FlowSteps({ current }: { current: number }) {
  return (
    <ol aria-label="Pasos" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      {STEPS.map((label, index) => {
        const state = stepState(index, current);
        return (
          <li
            key={label}
            aria-current={state === 'current' ? 'step' : undefined}
            data-step={state}
            className={cn(
              'flow-step flex items-center gap-1.5',
              state === 'current' ? 'text-ink' : 'text-muted',
            )}
          >
            <span
              className={cn(
                'flow-step__dot numeric flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-semibold',
                STEP_TONE[state],
              )}
            >
              {state === 'done' ? <Icon name="circle-check" size={12} play /> : index + 1}
            </span>
            {label}
            {index < STEPS.length - 1 ? (
              <span className="flow-step__line" aria-hidden="true" />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** Where a part comes in as the step rises: the `rise` utility staggers by it. */
function rise(order: number): CSSProperties {
  return { '--rise': order } as CSSProperties;
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rise rounded-control border border-danger/25 bg-danger-bg px-3 py-2 text-xs text-danger"
    >
      {children}
    </p>
  );
}

type FileStepProps = {
  title: string;
  /** The file being read, while it is; then how many activities it had, while the bars settle. */
  status: string | null;
  error: string | null;
  stage: RefObject<GrainStageHandle | null>;
  settleTo: StageRow[] | null;
  onSettled: () => void;
  onFile: (file: File | undefined) => void;
  onPick: () => void;
  onCancel: (() => void) | null;
};

/**
 * Step 1: the file. The grain site fills the drop area and answers it: a file dragged over brings
 * a crane's hook down to it; dropped, the hook hoists it while it is read; read, the bars settle
 * into the program's.
 */
export function FileStep({
  title,
  status,
  error,
  stage,
  settleTo,
  onSettled,
  onFile,
  onPick,
  onCancel,
}: FileStepProps) {
  const [over, setOver] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setOver(true);
    const rect = box.current?.getBoundingClientRect();
    if (rect) stage.current?.gather(event.clientX - rect.left, event.clientY - rect.top);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setOver(false);
    stage.current?.release();
    onFile(event.dataTransfer.files[0]);
  }

  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={() => {
        setOver(false);
        stage.current?.release();
      }}
      onDrop={onDrop}
      className={cn(
        'mx-4 mb-4 overflow-hidden rounded-container border bg-raised/40 transition-colors duration-180',
        over ? 'border-focus' : 'border-line',
      )}
    >
      <div ref={box} className="h-48 sm:h-64">
        <GrainStage ref={stage} settleTo={settleTo} onSettled={onSettled} className="h-full" />
      </div>
      <div className="flex flex-col gap-3 border-t border-line/60 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <div aria-live="polite" className="min-w-0">
          <p className="text-sm font-semibold text-ink">
            {status ?? (over ? 'Suéltalo para leerlo' : title)}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            Un Excel (.xlsx) de barras: una fila por actividad, con DURACIÓN y COSTO.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button icon="upload" size="sm" onClick={onPick} disabled={status !== null}>
            Elegir archivo
          </Button>
          {onCancel ? (
            <Button size="sm" variant="ghost" onClick={onCancel}>
              Cancelar
            </Button>
          ) : null}
        </div>
      </div>
      {error ? (
        <div className="px-4 pb-4 sm:px-5">
          <Alert>{error}</Alert>
        </div>
      ) : null}
    </div>
  );
}

function changeText(change: ActivityChange): string {
  if (change.kind === 'added') return `${change.name} es nueva`;
  if (change.kind === 'removed') return `${change.name} ya no está`;
  const when = change.days > 0 ? 'después' : 'antes';
  return `${change.name} termina ${formatDays(Math.abs(change.days))} ${when}`;
}

const SHOWN_CHANGES = 6;

/** What the new revision changes against the one in force. */
function Changes({ inForce }: { inForce: InForceComparison }) {
  const { endDay, activities } = inForce.changes;
  const end =
    endDay.to === endDay.from
      ? `termina el mismo día, el ${endDay.to}`
      : `termina el día ${endDay.to}, no el ${endDay.from}`;
  const more = activities.length - SHOWN_CHANGES;
  return (
    <div className="rise mb-4 rounded-control border border-line bg-raised p-3 text-xs">
      <p className="font-medium text-ink">
        Contra la revisión vigente ({inForce.revision}): {end}.
      </p>
      {activities.length === 0 ? (
        <p className="mt-1 text-muted">Ninguna actividad cambia de fecha.</p>
      ) : (
        <ul className="mt-2 space-y-0.5 text-muted">
          {activities.slice(0, SHOWN_CHANGES).map((change) => (
            <li key={`${change.kind}-${change.name}`}>{changeText(change)}</li>
          ))}
          {more > 0 ? <li>y {more} cambios más</li> : null}
        </ul>
      )}
    </div>
  );
}

const DATE_HINTS: Record<NonNullable<DetailValues['dateFrom']>, string> = {
  archivo: 'Tomada del archivo.',
  vigente: 'La de la revisión vigente.',
};

const FIELD = 'h-9 rounded-control border border-control-line bg-surface px-2 text-[13px] text-ink';

type Revising = { name: string; revision: number; replacesDraft: boolean } | null;

/** Why the upload cannot be put in force yet; `null` when it can. */
function activationGap(values: DetailValues, replacing: boolean): string | null {
  if (values.name.trim() === '') return 'Ponle nombre al programa.';
  if (values.startsOn === '')
    return 'Para activarlo falta la fecha de inicio; sin ella se guarda como borrador.';
  return replacing && values.reason.trim() === ''
    ? 'Para activarla falta el motivo del cambio.'
    : null;
}

/**
 * The step's heading, for assistive tech: the card's own title and the steps already say where
 * the upload is. A revision that replaces the pending draft says so.
 */
function DetailsHeading({ revising }: { revising: Revising }) {
  return (
    <>
      <h3 id="datos-title" className="sr-only">
        {revising ? `Datos de la revisión ${revising.revision}` : 'Datos del programa'}
      </h3>
      {revising?.replacesDraft ? (
        <p className="rise mb-3 flex items-center gap-1.5 text-xs text-muted">
          <Icon name="info" size={14} className="text-info" />
          Reemplaza al borrador pendiente de {revising.name}.
        </p>
      ) : null}
    </>
  );
}

type FieldsProps = {
  named: boolean;
  replacing: boolean;
  values: DetailValues;
  onDetails: (change: Partial<UploadDetails>) => void;
};

/** The name (a new program only), the start date and, over a revision in force, the reason. */
function DetailFields({ named, replacing, values, onDetails }: FieldsProps) {
  const id = useId();
  return (
    <div className="flex flex-wrap items-start gap-3">
      {named ? (
        <label className="rise flex flex-col gap-1 text-xs text-muted" style={rise(1)}>
          Nombre del programa
          <input
            type="text"
            required
            maxLength={PROGRAM_NAME_MAX}
            value={values.name}
            onChange={(event) => onDetails({ name: event.target.value })}
            className={cn(FIELD, 'w-64 max-w-full')}
          />
        </label>
      ) : null}
      <div className="rise flex flex-col gap-1 text-xs text-muted" style={rise(2)}>
        <label htmlFor={`${id}-fecha`}>Fecha de inicio</label>
        <input
          id={`${id}-fecha`}
          type="date"
          value={values.startsOn}
          aria-describedby={values.dateFrom ? `${id}-origen` : undefined}
          onChange={(event) => onDetails({ startsOn: event.target.value })}
          className={FIELD}
        />
        {values.dateFrom ? (
          <span id={`${id}-origen`} className="flex items-center gap-1 text-[11px] text-info">
            <span className="h-1.5 w-1.5 rounded-full bg-chart-financial" aria-hidden="true" />
            {DATE_HINTS[values.dateFrom]}
          </span>
        ) : null}
      </div>
      {replacing ? (
        <label
          className="rise flex min-w-[16rem] flex-1 flex-col gap-1 text-xs text-muted"
          style={rise(3)}
        >
          Motivo del cambio
          <input
            type="text"
            maxLength={REASON_MAX}
            value={values.reason}
            placeholder="Ej. atraso en cimentación por lluvias"
            onChange={(event) => onDetails({ reason: event.target.value })}
            className={FIELD}
          />
        </label>
      ) : null}
    </div>
  );
}

type SaveProps = {
  activateLabel: string;
  gap: string | null;
  named: boolean;
  pending: boolean;
  onSave: (intent: Exclude<ImportIntent, 'preview'>) => void;
  onBack: () => void;
};

/** Put it in force (once nothing is missing) or keep it as a draft. */
function SaveButtons({ activateLabel, gap, named, pending, onSave, onBack }: SaveProps) {
  return (
    <>
      <div className="rise mt-4 flex flex-wrap items-center gap-2" style={rise(4)}>
        <Button
          size="sm"
          icon="circle-check"
          disabled={pending || gap !== null}
          onClick={() => onSave('activate')}
        >
          {pending ? 'Guardando…' : activateLabel}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={pending || !named}
          onClick={() => onSave('draft')}
        >
          Guardar como borrador
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={onBack}>
          Atrás
        </Button>
      </div>
      {gap ? <p className="mt-2 text-[11px] text-muted">{gap}</p> : null}
    </>
  );
}

type DetailsStepProps = {
  /** The program a new revision is for, and the number it will take; `null` for a new program. */
  revising: Revising;
  preview: ImportPreview;
  values: DetailValues;
  onDetails: (change: Partial<UploadDetails>) => void;
  pending: boolean;
  error: string | null;
  onSave: (intent: Exclude<ImportIntent, 'preview'>) => void;
  onBack: () => void;
};

/** Step 3: the name, the start date and, over a revision in force, the reason; then save. */
export function DetailsStep({
  revising,
  preview,
  values,
  onDetails,
  pending,
  error,
  onSave,
  onBack,
}: DetailsStepProps) {
  const replacing = preview.inForce !== null;
  return (
    <section aria-labelledby="datos-title" className="px-4 pb-4">
      <DetailsHeading revising={revising} />
      {preview.inForce ? <Changes inForce={preview.inForce} /> : null}
      <DetailFields
        named={revising === null}
        replacing={replacing}
        values={values}
        onDetails={onDetails}
      />
      {error ? (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      <SaveButtons
        activateLabel={revising ? `Activar revisión ${revising.revision}` : 'Activar programa'}
        gap={activationGap(values, replacing)}
        named={values.name.trim() !== ''}
        pending={pending}
        onSave={onSave}
        onBack={onBack}
      />
    </section>
  );
}
