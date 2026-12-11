'use client';

import { useId, type ReactNode } from 'react';
import { Chip } from '@/shared/ui/chip';
import { Icon } from '@/shared/ui/icon';
import { NOTE_MAX, TITLE_MAX, type ActivityChoice, type IssueActivity } from '../model/issue';

/**
 * The report's fields (issue-report.tsx), each a box with its label inside like the Programa's,
 * or a row of chips under its name; what the obra already used is a click away.
 */

type TitleFieldProps = { value: string; onChange: (title: string) => void };

/** What happened, set like a title, with a count that shows while it is typed in. */
export function TitleField({ value, onChange }: TitleFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id} className="field__label">
        Qué pasó
      </label>
      <div className="flex items-end gap-3">
        <textarea
          id={id}
          name="title"
          required
          rows={2}
          maxLength={TITLE_MAX}
          value={value}
          placeholder="Ej. Grieta en la columna C-4 del nivel 3"
          onChange={(event) => onChange(event.target.value)}
          className="field__input field__input--title resize-none"
        />
        <span aria-hidden="true" className="field__count numeric">
          {value.length}/{TITLE_MAX}
        </span>
      </div>
    </div>
  );
}

type TextFieldProps = {
  label: string;
  name: string;
  value: string;
  max: number;
  placeholder: string;
  /** What the obra used before, most recent first: a click fills the box. */
  recent: readonly string[];
  onChange: (value: string) => void;
  required?: boolean;
};

/** A short text, such as where or who, with what the obra used before a click away. */
export function TextField({
  label,
  name,
  value,
  max,
  placeholder,
  recent,
  onChange,
  required,
}: TextFieldProps) {
  const id = useId();
  return (
    <div className="space-y-2">
      <div className="field">
        <label htmlFor={id} className="field__label">
          {label}
        </label>
        <input
          id={id}
          name={name}
          type="text"
          required={required}
          maxLength={max}
          value={value}
          autoComplete="off"
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className="field__input"
        />
      </div>
      {recent.length > 0 ? (
        <div role="group" aria-label={`${label}: usados antes`} className="flex flex-wrap gap-1.5">
          {recent.map((option, index) => (
            <Chip
              key={option}
              order={index}
              pressed={value.trim().toLowerCase() === option.toLowerCase()}
              onClick={() => onChange(option)}
            >
              {option}
            </Chip>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export type ChoiceOption<T extends string> = { value: T; label: string; critical?: boolean };

type ChoiceFieldProps<T extends string> = {
  label: string;
  options: readonly ChoiceOption<T>[];
  value: T | null;
  onChange: (value: T | null) => void;
  /** Whether a click on the option picked lets it go, leaving none. */
  clearable?: boolean;
  /** Said after the chips, such as the day a due chip stands for. */
  after?: ReactNode;
};

/** One choice among a few, as a row of chips under its name. */
export function ChoiceField<T extends string>({
  label,
  options,
  value,
  onChange,
  clearable = true,
  after,
}: ChoiceFieldProps<T>) {
  const pick = (option: T) => onChange(clearable && value === option ? null : option);
  return (
    <fieldset className="space-y-2">
      <legend className="choice__label">{label}</legend>
      <div className="flex flex-wrap items-center gap-1.5">
        {options.map((option, index) => (
          <Chip
            key={option.value}
            order={index}
            pressed={value === option.value}
            tone={option.critical ? 'critical' : undefined}
            onClick={() => pick(option.value)}
          >
            {option.label}
          </Chip>
        ))}
        {after}
      </div>
    </fieldset>
  );
}

const SHOWN_ACTIVITIES = 4;

function sameActivity(a: IssueActivity | null, b: IssueActivity): boolean {
  return a?.program === b.program && a.name === b.name;
}

type ActivityFieldProps = {
  activities: readonly ActivityChoice[];
  value: IssueActivity | null;
  onChange: (activity: IssueActivity | null) => void;
};

/**
 * The program activity the incidencia touches: those under way today a click away, critical ones
 * first and in Racing; any other of the programs in force from the list beside them.
 */
export function ActivityField({ activities, value, onChange }: ActivityFieldProps) {
  const id = useId();
  const shown = activities.filter((activity) => activity.underWay).slice(0, SHOWN_ACTIVITIES);
  const listed = value !== null && !shown.some((activity) => sameActivity(value, activity));
  const index = activities.findIndex((activity) => sameActivity(value, activity));
  const programs = [...new Set(activities.map((activity) => activity.program))];
  return (
    <fieldset className="space-y-2">
      <legend className="choice__label">Actividad del programa</legend>
      {activities.length === 0 ? (
        <p className="text-xs text-muted">
          Sin programa vigente en esta obra: queda sin actividad.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          {shown.map((activity, order) => (
            <Chip
              key={`${activity.program}·${activity.name}·${order}`}
              order={order}
              title={`${activity.program} · ${activity.name}`}
              pressed={sameActivity(value, activity)}
              tone={activity.critical ? 'critical' : undefined}
              onClick={() => onChange(sameActivity(value, activity) ? null : activity)}
            >
              <span className="max-w-[22ch] truncate">{activity.name}</span>
            </Chip>
          ))}
          <span className="choice-select" data-picked={listed ? '' : undefined}>
            <label htmlFor={id} className="sr-only">
              Otra actividad
            </label>
            <select
              id={id}
              value={listed ? String(index) : ''}
              onChange={(event) => onChange(activities[Number(event.target.value)] ?? null)}
            >
              <option value="">{shown.length > 0 ? 'Otra actividad' : 'Elegir actividad'}</option>
              {programs.map((program) => (
                <optgroup key={program} label={program}>
                  {activities.map((activity, at) =>
                    activity.program === program ? (
                      <option key={at} value={at}>
                        {activity.name}
                      </option>
                    ) : null,
                  )}
                </optgroup>
              ))}
            </select>
            <Icon name="chevron-down" size={14} />
          </span>
        </div>
      )}
    </fieldset>
  );
}

type NoteFieldProps = {
  label: string;
  value: string;
  onChange: (note: string) => void;
  placeholder: string;
  /** What is commonly said, a click to start from. */
  suggestions?: readonly string[];
  required?: boolean;
};

/** A few lines on how or why, such as the reason to reopen, sent as the record's note. */
export function NoteField({
  label,
  value,
  onChange,
  placeholder,
  suggestions = [],
  required,
}: NoteFieldProps) {
  const id = useId();
  return (
    <div className="space-y-2">
      <div className="field">
        <label htmlFor={id} className="field__label">
          {label}
        </label>
        <textarea
          id={id}
          name="note"
          rows={2}
          required={required}
          maxLength={NOTE_MAX}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className="field__input resize-none"
        />
      </div>
      {suggestions.length > 0 ? (
        <div role="group" aria-label={`${label}: frecuentes`} className="flex flex-wrap gap-1.5">
          {suggestions.map((suggestion, index) => (
            <Chip
              key={suggestion}
              order={index}
              pressed={value === suggestion}
              onClick={() => onChange(suggestion)}
            >
              {suggestion}
            </Chip>
          ))}
        </div>
      ) : null}
    </div>
  );
}
