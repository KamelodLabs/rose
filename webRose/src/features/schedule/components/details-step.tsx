'use client';

import type { CSSProperties } from 'react';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import type {
  DetailValues,
  ImportIntent,
  ImportPreview,
  UploadDetails,
} from '../model/import-state';
import {
  compareRevisions,
  type ActivityChange,
  type RevisionChanges,
} from '../model/program-changes';
import { formatDays } from '../model/program-format';
import { shortestEndDay, stretchProgram } from '../model/program-stretch';
import { NameField, ReasonField } from './detail-fields';
import { Alert } from './program-flow-steps';
import { StartDateField } from './start-date-field';

/** Where a part comes in as the step rises: the `rise` utility staggers by it. */
function rise(order: number): CSSProperties {
  return { '--rise': order } as CSSProperties;
}

function changeText(change: ActivityChange): string {
  if (change.kind === 'added') return `${change.name} es nueva`;
  if (change.kind === 'removed') return `${change.name} ya no está`;
  const when = change.days > 0 ? 'después' : 'antes';
  return `${change.name} termina ${formatDays(Math.abs(change.days))} ${when}`;
}

/** The mark of a change: added, gone, or later or earlier. */
function changeMark(change: ActivityChange): string {
  if (change.kind === 'added') return '+';
  if (change.kind === 'removed') return '−';
  return change.days > 0 ? '→' : '←';
}

const SHOWN_CHANGES = 6;

/** What the new revision changes against the one in force, a row per change rising in turn. */
function Changes({ revision, changes }: { revision: number; changes: RevisionChanges }) {
  const { endDay, activities } = changes;
  const end =
    endDay.to === endDay.from
      ? `termina el mismo día, el ${endDay.to}`
      : `termina el día ${endDay.to}, no el ${endDay.from}`;
  const more = activities.length - SHOWN_CHANGES;
  return (
    <div className="rise mb-5 rounded-container border border-line/70 bg-raised/50 p-3.5 text-xs">
      <p className="flex items-center gap-2 font-medium text-ink">
        <Icon name="gantt" size={16} play className="shrink-0 text-muted" />
        <span>
          Contra la revisión vigente ({revision}): {end}.
        </span>
      </p>
      {activities.length === 0 ? (
        <p className="mt-1.5 text-muted">Ninguna actividad cambia de fecha.</p>
      ) : (
        <ul className="mt-2.5 grid gap-x-6 gap-y-1 text-muted sm:grid-cols-2">
          {activities.slice(0, SHOWN_CHANGES).map((change, index) => (
            <li
              key={`${change.kind}-${change.name}`}
              data-kind={change.kind}
              className="change rise flex items-center gap-2"
              style={rise(index + 1)}
            >
              <span aria-hidden="true" className="change__mark">
                {changeMark(change)}
              </span>
              <span>{changeText(change)}</span>
            </li>
          ))}
          {more > 0 ? <li className="pl-6">y {more} cambios más</li> : null}
        </ul>
      )}
    </div>
  );
}

type Revising = { name: string; revision: number; replacesDraft: boolean } | null;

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

type Requirement = { label: string; done: boolean };

/** What activating needs: the name (a new program), the start date and, over one in force, why. */
function requirementsOf(values: DetailValues, named: boolean, replacing: boolean): Requirement[] {
  return [
    ...(named ? [{ label: 'Nombre', done: values.name.trim() !== '' }] : []),
    { label: 'Fecha de inicio', done: values.startsOn !== '' },
    ...(replacing ? [{ label: 'Motivo del cambio', done: values.reason.trim() !== '' }] : []),
  ];
}

/**
 * Each need of the activation, while any is missing: its ring fills and its check draws itself
 * once it is met. With nothing missing it goes, and the activate button, armed, says so.
 */
function Requirements({ items }: { items: Requirement[] }) {
  if (items.every((item) => item.done)) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span aria-hidden="true" className="text-muted">
        Para activar
      </span>
      <ul aria-label="Para activar" className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {items.map((item) => (
          <li key={item.label} data-done={item.done ? '' : undefined} className="req">
            <svg viewBox="0 0 14 14" aria-hidden="true" className="req__mark">
              <circle cx="7" cy="7" r="5.75" />
              <path d="m4.4 7.2 1.8 1.8 3.5-3.7" pathLength={1} />
            </svg>
            {item.label}
            <span className="sr-only">{item.done ? ': listo' : ': falta'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type ActivateProps = { label: string; ready: boolean; pending: boolean; onClick: () => void };

/**
 * The step's main action: grey while something is missing, it arms itself once nothing is, a run
 * of grain crossing it as it turns primary and its check drawing; while saving, its dots flow.
 */
function ActivateButton({ label, ready, pending, onClick }: ActivateProps) {
  return (
    <button
      type="button"
      disabled={pending || !ready}
      data-ready={ready ? '' : undefined}
      onClick={onClick}
      className="arm"
    >
      <Icon name="circle-check" size={16} play={ready} />
      <span>{pending ? 'Guardando' : label}</span>
      {pending ? (
        <span aria-hidden="true" className="pending-dots">
          <i />
          <i />
          <i />
        </span>
      ) : null}
    </button>
  );
}

type SaveProps = {
  activateLabel: string;
  requirements: Requirement[];
  named: boolean;
  pending: boolean;
  onSave: (intent: Exclude<ImportIntent, 'preview'>) => void;
  onBack: () => void;
};

/** Back to the reading, or save: as a draft (with a name) or in force (once nothing is missing). */
function SaveBar({ activateLabel, requirements, named, pending, onSave, onBack }: SaveProps) {
  return (
    <div
      className="rise mt-6 flex flex-wrap items-center gap-3 border-t border-line/60 pt-4"
      style={rise(4)}
    >
      <Button size="sm" variant="ghost" icon="arrow-left" disabled={pending} onClick={onBack}>
        Atrás
      </Button>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-x-5 gap-y-3">
        <Requirements items={requirements} />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={pending || !named}
            onClick={() => onSave('draft')}
          >
            Guardar como borrador
          </Button>
          <ActivateButton
            label={activateLabel}
            ready={requirements.every((item) => item.done)}
            pending={pending}
            onClick={() => onSave('activate')}
          />
        </div>
      </div>
    </div>
  );
}

type DetailsStepProps = {
  /** The program a new revision is for, and the number it will take; `null` for a new program. */
  revising: Revising;
  preview: ImportPreview;
  values: DetailValues;
  today: string;
  onDetails: (change: Partial<UploadDetails>) => void;
  pending: boolean;
  error: string | null;
  onSave: (intent: Exclude<ImportIntent, 'preview'>) => void;
  onBack: () => void;
};

/**
 * Step 3: the name (a new program), the reason (over a revision in force) and the start date,
 * picked on a month always open beside them, as the end, which stretches the program to it; then
 * save. Over a revision in force, it says what the program as it will be saved changes; the bar
 * under them says what activating still needs.
 */
export function DetailsStep({
  revising,
  preview,
  values,
  today,
  onDetails,
  pending,
  error,
  onSave,
  onBack,
}: DetailsStepProps) {
  const named = revising === null;
  const { inForce } = preview;
  const program =
    values.endDay === null ? preview.program : stretchProgram(preview.program, values.endDay);
  return (
    <section aria-labelledby="datos-title" className="px-4 pb-4">
      <DetailsHeading revising={revising} />
      {inForce ? (
        <Changes revision={inForce.revision} changes={compareRevisions(inForce.program, program)} />
      ) : null}
      <StartDateField
        value={values.startsOn}
        onChange={(startsOn) => onDetails({ startsOn })}
        today={today}
        origin={values.dateFrom}
        days={values.endDay ?? preview.endDay}
        end={{
          fileDays: preview.endDay,
          shortest: shortestEndDay(preview.program),
          onDays: (endDay) => onDetails({ endDay }),
        }}
      >
        {named ? <NameField value={values.name} onChange={(name) => onDetails({ name })} /> : null}
        {inForce ? (
          <ReasonField value={values.reason} onChange={(reason) => onDetails({ reason })} />
        ) : null}
      </StartDateField>
      {error ? (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      ) : null}
      <SaveBar
        activateLabel={revising ? `Activar revisión ${revising.revision}` : 'Activar programa'}
        requirements={requirementsOf(values, named, inForce !== null)}
        named={values.name.trim() !== ''}
        pending={pending}
        onSave={onSave}
        onBack={onBack}
      />
    </section>
  );
}
