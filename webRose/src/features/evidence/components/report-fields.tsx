'use client';

import { useId, type CSSProperties } from 'react';
import { Chip } from '@/shared/ui/chip';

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

type ChoiceProps<T extends string> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
  clearable?: boolean;
};
export function ChoiceField<T extends string>({
  label,
  options,
  value,
  onChange,
  clearable = true,
}: ChoiceProps<T>) {
  return (
    <label className="crew-picker">
      <span>{label}</span>
      <select
        value={value ?? ''}
        onChange={(e) => onChange(options.find((o) => o.value === e.target.value)?.value ?? null)}
      >
        {clearable && <option value="">Seleccionar tipo</option>}
        {options.map((o) => (
          <option value={o.value} key={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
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
