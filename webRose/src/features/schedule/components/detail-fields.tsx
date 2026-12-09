'use client';

import { useId } from 'react';
import { PROGRAM_NAME_MAX, REASON_MAX } from '../model/import-state';
import { Chip } from './chip';

type NameFieldProps = {
  value: string;
  /** Whether the name is still the one taken from the file. */
  fromFile: boolean;
  onChange: (name: string) => void;
};

/** What the name's hint says: that it is missing, or that it came from the file; else nothing. */
function nameHint(value: string, fromFile: boolean): { text: string; need: boolean } | null {
  if (value.trim() === '') return { text: 'Ponle nombre al programa.', need: true };
  return fromFile ? { text: 'Tomado del nombre del archivo.', need: false } : null;
}

/**
 * The new program's name, set like a title: its own label inside the box, a count that shows
 * while it is typed in, and Glacial grain running along its foot on focus. While nobody typed
 * it, it says it came from the file's name; left blank, that it needs one.
 */
export function NameField({ value, fromFile, onChange }: NameFieldProps) {
  const id = useId();
  const hint = nameHint(value, fromFile);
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
            aria-describedby={hint ? `${id}-pista` : undefined}
            onChange={(event) => onChange(event.target.value)}
            className="field__input field__input--title"
          />
          <span aria-hidden="true" className="field__count numeric">
            {value.length}/{PROGRAM_NAME_MAX}
          </span>
        </div>
      </div>
      {hint ? (
        <p
          key={hint.text}
          id={`${id}-pista`}
          data-need={hint.need ? '' : undefined}
          className="field__hint"
        >
          <span className="field__hint-dot" aria-hidden="true" />
          {hint.text}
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
