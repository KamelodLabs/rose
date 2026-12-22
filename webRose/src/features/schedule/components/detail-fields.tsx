'use client';

import { useId } from 'react';
import { PROGRAM_NAME_MAX, REASON_MAX } from '../model/import-state';
import { Chip } from '@/shared/ui/chip';

type NameFieldProps = {
  value: string;
  onChange: (name: string) => void;
};

/**
 * The new program's name, set like a title: its own label inside the box, a count that shows
 * while it is typed in, and Glacial grain running along its foot on focus. Left blank, it says
 * that it needs one; the file's name it starts from needs no word.
 */
export function NameField({ value, onChange }: NameFieldProps) {
  const id = useId();
  const missing = value.trim() === '';
  return (
    <div className="space-y-1.5">
      <div className="field">
        <label htmlFor={id} className="field__label">
          Nombre del programa
        </label>
        <div className="flex items-baseline gap-3">
          <input
            id={id}
            type="text"
            required
            maxLength={PROGRAM_NAME_MAX}
            value={value}
            autoComplete="off"
            spellCheck={false}
            aria-describedby={missing ? `${id}-pista` : undefined}
            onChange={(event) => onChange(event.target.value)}
            className="field__input field__input--title"
          />
          <span aria-hidden="true" className="field__count numeric">
            {value.length}/{PROGRAM_NAME_MAX}
          </span>
        </div>
      </div>
      {missing ? (
        <p id={`${id}-pista`} data-need="" className="field__hint">
          <span className="field__hint-dot" aria-hidden="true" />
          Ponle nombre al programa.
        </p>
      ) : null}
    </div>
  );
}

/** Reasons a revision commonly replaces the one in force, a click to start from. */
const REASONS = [
  'Atraso por lluvias',
  'Cambio de proyecto',
  'Falta de materiales',
  'Petición del cliente',
] as const;

type ReasonFieldProps = {
  value: string;
  onChange: (reason: string) => void;
  /** Names the box, for a form that sends the reason itself. */
  name?: string;
};

/** Why a revision replaces the one in force: typed, or started from a common reason. */
export function ReasonField({ value, onChange, name }: ReasonFieldProps) {
  const id = useId();
  return (
    <div className="space-y-2">
      <div className="field">
        <label htmlFor={id} className="field__label">
          Motivo del cambio
        </label>
        <textarea
          id={id}
          name={name}
          rows={2}
          maxLength={REASON_MAX}
          value={value}
          placeholder="Ej. atraso en cimentación por lluvias"
          onChange={(event) => onChange(event.target.value)}
          className="field__input resize-none"
        />
      </div>
      <div role="group" aria-label="Motivos frecuentes" className="flex flex-wrap gap-1.5">
        {REASONS.map((reason, index) => (
          <Chip
            key={reason}
            pressed={value === reason}
            order={index}
            onClick={() => onChange(reason)}
          >
            {reason}
          </Chip>
        ))}
      </div>
    </div>
  );
}
