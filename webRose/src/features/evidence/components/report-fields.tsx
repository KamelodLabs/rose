'use client';

import { useId, type CSSProperties, type ReactNode, type Ref } from 'react';
import { Chip } from '@/shared/ui/chip';
import { Icon, type IconName } from '@/shared/ui/icon';
import { SearchSelect } from '@/shared/ui/search-select';
import { NOTE_MAX, TITLE_MAX, type ActivityChoice, type IssueActivity } from '../model/issue';

/**
 * The report's fields (issue-report.tsx): its title set as the card's headline, the others each a
 * box with its label inside like the Programa's, or a row of chips under its name; what the obra
 * already used is a click away.
 */

type TitleFieldProps = {
  value: string;
  onChange: (title: string) => void;
  /** Enter, which a title has no use for, goes on to the next field. */
  onNext: () => void;
};

/**
 * The incidencia's title, the headline of its card: what happened, in a line. It grows to a second
 * line if it must; its count shows while it is typed in, and a run of grain lines its foot.
 */
export function TitleField({ value, onChange, onNext }: TitleFieldProps) {
  const id = useId();
  return (
    <div className="headline">
      <label htmlFor={id} className="sr-only">
        Título
      </label>
      <textarea
        id={id}
        name="title"
        required
        rows={1}
        maxLength={TITLE_MAX}
        value={value}
        placeholder="Título de la incidencia"
        onChange={(event) => onChange(event.target.value.replace(/\s*\n\s*/g, ' '))}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.metaKey || event.ctrlKey) return;
          if (event.nativeEvent.isComposing) return;
          event.preventDefault();
          onNext();
        }}
        className="headline__input"
      />
      <span aria-hidden="true" className="headline__count numeric">
        {value.length}/{TITLE_MAX}
      </span>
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
  /** A glyph before what is typed, such as the pin of where. */
  icon?: IconName;
  inputRef?: Ref<HTMLInputElement>;
  /** Hears when the box takes and leaves the focus. */
  onFocusChange?: (focused: boolean) => void;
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
  icon,
  inputRef,
  onFocusChange,
}: TextFieldProps) {
  const id = useId();
  return (
    <div className="space-y-2">
      <div className="field">
        <label htmlFor={id} className="field__label">
          {label}
        </label>
        <div className="field__row">
          {icon ? <Icon name={icon} size={16} className="field__icon" /> : null}
          <input
            ref={inputRef}
            id={id}
            name={name}
            type="text"
            required={required}
            maxLength={max}
            value={value}
            autoComplete="off"
            placeholder={placeholder}
            onChange={(event) => onChange(event.target.value)}
            onFocus={() => onFocusChange?.(true)}
            onBlur={() => onFocusChange?.(false)}
            className="field__input"
          />
        </div>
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

function sameActivity(a: IssueActivity | null, b: IssueActivity): boolean {
  return a?.program === b.program && a.name === b.name;
}

/** The group of the activities under way today, listed first. */
const UNDER_WAY = 'En curso hoy';

type ActivityFieldProps = {
  activities: readonly ActivityChoice[];
  value: IssueActivity | null;
  onChange: (activity: IssueActivity | null) => void;
};

/**
 * The program activity the incidencia touches, picked from Duspine's own select with its search:
 * those under way today first, critical ones with a Racing dot, then each program's in its order.
 */
export function ActivityField({ activities, value, onChange }: ActivityFieldProps) {
  if (activities.length === 0) {
    return (
      <div className="field field--quiet">
        <span className="field__label">Actividad del programa</span>
        <p className="field__input text-muted">Sin programa vigente en esta obra</p>
      </div>
    );
  }
  const several = new Set(activities.map((activity) => activity.program)).size > 1;
  const options = activities.map((activity, index) => ({
    value: String(index),
    label: activity.name,
    group: activity.underWay ? UNDER_WAY : activity.program,
    note: activity.underWay && several ? activity.program : undefined,
    critical: activity.critical,
  }));
  const index = activities.findIndex((activity) => sameActivity(value, activity));
  return (
    <SearchSelect
      label="Actividad del programa"
      placeholder="Elegir actividad"
      searchLabel="Buscar actividad"
      clearLabel="Quitar actividad"
      options={options}
      value={index < 0 ? null : String(index)}
      onChange={(picked) => onChange(picked === null ? null : (activities[Number(picked)] ?? null))}
    />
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
  /** How long it may be: a change's note by default, longer for a report's comments. */
  max?: number;
  /** The lines it shows empty; it grows with what is written, then scrolls. */
  rows?: number;
};

/**
 * A few lines on how or why, such as the reason to reopen or the report's comments, sent as the
 * record's note. It grows as it is written, and says how much room is left while it has the focus.
 */
export function NoteField({
  label,
  value,
  onChange,
  placeholder,
  suggestions = [],
  required,
  max = NOTE_MAX,
  rows = 2,
}: NoteFieldProps) {
  const id = useId();
  return (
    <div className="space-y-2">
      <div className="field note-field">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={id} className="field__label">
            {label}
          </label>
          <span aria-hidden="true" className="field__count numeric">
            {value.length}/{max}
          </span>
        </div>
        <textarea
          id={id}
          name="note"
          rows={rows}
          required={required}
          maxLength={max}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          style={{ '--rows': rows } as CSSProperties}
          className="field__input note-field__input"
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
