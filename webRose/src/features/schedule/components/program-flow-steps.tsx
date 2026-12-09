'use client';

import { useId, useRef, useState, type DragEvent, type ReactNode, type RefObject } from 'react';
import { cn } from '@/shared/lib/cn';
import { Badge } from '@/shared/ui/badge';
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
import { formatDays, formatMoney } from '../model/program-format';
import { GrainStage, type GrainStageHandle } from './grain-stage';
import { ProgramGantt } from './program-gantt';

const STEPS = ['Archivo', 'Lectura', 'Datos'] as const;

function stepTone(index: number, current: number): string {
  if (index < current) return 'border-transparent bg-info-bg text-info';
  return index === current ? 'border-ink text-ink' : 'border-line text-muted';
}

/** Where the upload is: 1 file, 2 reading, 3 details (DEC-028). */
export function FlowSteps({ current }: { current: number }) {
  return (
    <ol aria-label="Pasos" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
      {STEPS.map((label, index) => (
        <li
          key={label}
          aria-current={index === current ? 'step' : undefined}
          className={cn('flex items-center gap-1.5', index === current ? 'text-ink' : 'text-muted')}
        >
          <span
            className={cn(
              'numeric flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-semibold',
              stepTone(index, current),
            )}
          >
            {index < current ? <Icon name="circle-check" size={12} /> : index + 1}
          </span>
          {label}
          {index < STEPS.length - 1 ? (
            <span className="ml-1 h-px w-5 bg-line" aria-hidden="true" />
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-control border border-danger/25 bg-danger-bg px-3 py-2 text-xs text-danger"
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
 * Step 1: the file. The grain Gantt fills the drop area and answers it: a file dragged over pulls
 * the grain towards the pointer; dropped, it is read; read, the bars settle into the program's.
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
      <div ref={box} className="h-44 sm:h-56">
        <GrainStage ref={stage} settleTo={settleTo} onSettled={onSettled} className="h-full" />
      </div>
      <div className="flex flex-col gap-3 border-t border-line/60 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
        <div aria-live="polite">
          <p className="text-sm font-semibold text-ink">
            {status ?? (over ? 'Suéltalo para leerlo' : title)}
          </p>
          <p className="mt-1 max-w-[60ch] text-xs leading-relaxed text-muted">
            Duspine lee programas de barras: una fila por actividad con DURACIÓN y COSTO, los
            periodos en días (1-20, 21-40…) y las barras pintadas. Antes de guardar te mostramos lo
            que leyó.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button icon="upload" size="sm" onClick={onPick} disabled={status !== null}>
            Elegir archivo (.xlsx)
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

function CheckBadge({ check }: { check: ImportPreview['check'] }) {
  if (check.periodSums === 'match') {
    return <Badge tone="success">Las sumas por periodo cuadran con la hoja</Badge>;
  }
  if (check.periodSums === 'mismatch') {
    return (
      <Badge tone="warning">
        Las sumas por periodo no cuadran: hasta {formatMoney(check.largestGap, true)} de diferencia
      </Badge>
    );
  }
  return <Badge>La hoja no trae sumas por periodo para comprobar</Badge>;
}

function Swatch({ label, color }: { label: string; color: string | null }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="h-3 w-5 rounded-[4px] border border-line"
        style={{ background: color ?? 'transparent' }}
        aria-hidden="true"
      />
      {label}
      {color ? null : ' (color sin resolver)'}
    </span>
  );
}

function Warnings({ warnings }: { warnings: ImportPreview['warnings'] }) {
  if (warnings.length === 0) return null;
  return (
    <ul className="mt-3 space-y-1 text-xs">
      {warnings.map((warning) => (
        <li key={`${warning.code}-${warning.cell}`} className="flex gap-2">
          <Icon
            name="info"
            size={14}
            className={warning.level === 'warning' ? 'text-warning' : 'text-muted'}
          />
          <span className={warning.level === 'warning' ? 'text-ink' : 'text-muted'}>
            {warning.cell ? `${warning.cell}: ` : ''}
            {warning.message}
          </span>
        </li>
      ))}
    </ul>
  );
}

type ReadingStepProps = {
  preview: ImportPreview;
  today: string;
  onNext: () => void;
  onAnother: () => void;
  onCancel: (() => void) | null;
};

/** Step 2: what was read, drawn as the Gantt it will be, to be checked before anything is saved. */
export function ReadingStep({ preview, today, onNext, onAnother, onCancel }: ReadingStepProps) {
  return (
    <section aria-labelledby="lectura-title">
      <div className="flex flex-col gap-3 px-4 pb-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h3 id="lectura-title" className="text-sm font-semibold text-ink">
            Así leímos {preview.fileName}
          </h3>
          <p className="numeric mt-1 text-[13px] text-ink">
            {preview.activities} actividades · {preview.critical} sin holgura · termina el día{' '}
            {preview.endDay} de {preview.totalDays} · {preview.periods} periodos
            {preview.cost === null ? '' : ` · ${formatMoney(preview.cost, true)}`}
          </p>
          <p className="mt-0.5 text-xs text-muted">Hoja {preview.sheetName}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
            <CheckBadge check={preview.check} />
            <span>Así leímos las barras:</span>
            <Swatch label="Ejecución" color={preview.colors.execution} />
            {preview.colors.float || preview.colors.execution ? (
              <Swatch label="Holgura" color={preview.colors.float} />
            ) : null}
          </div>
          <Warnings warnings={preview.warnings} />
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button size="sm" iconAfter="arrow-right" onClick={onNext}>
            Continuar
          </Button>
          <Button size="sm" variant="secondary" onClick={onAnother}>
            Elegir otro archivo
          </Button>
          {onCancel ? (
            <Button size="sm" variant="ghost" onClick={onCancel}>
              Cancelar
            </Button>
          ) : null}
        </div>
      </div>
      <div className="overflow-x-auto border-t border-line">
        <div className="min-w-[67rem] px-4">
          <ProgramGantt program={preview.program} today={today} />
        </div>
      </div>
    </section>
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
    <div className="mt-4 rounded-control border border-line bg-raised p-3 text-xs">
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

function DetailsHeading({ revising }: { revising: Revising }) {
  if (!revising) {
    return (
      <h3 id="datos-title" className="text-sm font-semibold text-ink">
        Datos del programa
      </h3>
    );
  }
  return (
    <>
      <h3 id="datos-title" className="text-sm font-semibold text-ink">
        Datos de la revisión {revising.revision}
      </h3>
      <p className="mt-1 text-xs text-muted">
        Nueva revisión de <span className="font-medium text-ink">{revising.name}</span>
        {revising.replacesDraft ? '; reemplaza a su borrador.' : '.'}
      </p>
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
    <div className="mt-4 flex flex-wrap items-start gap-3">
      {named ? (
        <label className="flex flex-col gap-1 text-xs text-muted">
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
      <div className="flex flex-col gap-1 text-xs text-muted">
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
          <span id={`${id}-origen`} className="text-[11px]">
            {DATE_HINTS[values.dateFrom]}
          </span>
        ) : null}
      </div>
      {replacing ? (
        <label className="flex min-w-[16rem] flex-1 flex-col gap-1 text-xs text-muted">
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
      <div className="mt-4 flex flex-wrap items-center gap-2">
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
