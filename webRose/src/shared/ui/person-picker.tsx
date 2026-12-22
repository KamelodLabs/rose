'use client';
import { createContext, useContext, useId, useState, type Ref } from 'react';

export const Crew = createContext<{ people: string[]; places: string[] }>({
  people: [],
  places: [],
});

export function Initials({ name }: { name: string }) {
  const parts = name
    .split('@')[0]!
    .split(/[\s._-]+/)
    .filter(Boolean);
  return (
    <span className="crew-initials" aria-hidden>
      {parts
        .slice(0, 2)
        .map((p) => p[0])
        .join('')
        .toUpperCase() || '·'}
    </span>
  );
}

type Props = {
  initial?: string;
  label: string;
  name: string;
  value?: string;
  onChange?: (value: string) => void;
  recent?: readonly string[];
  max?: number;
  required?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  onFocusChange?: (focused: boolean) => void;
  place?: boolean;
  placeholder?: string;
};
export function PersonPicker({
  initial,
  label,
  name,
  value,
  onChange,
  recent = [],
  max = 100,
  required,
  inputRef,
  onFocusChange,
  place,
  placeholder,
}: Props) {
  const { people, places } = useContext(Crew);
  const [draft, set] = useState(initial || '');
  const id = useId();
  const selected = value ?? draft;
  const options = Array.from(new Set([...(place ? places : people), ...recent])).filter(
    (item) => item && item.length <= max,
  );
  return (
    <div className="crew-picker">
      <label htmlFor={id}>{label}</label>
      <div>
        {!place && selected && <Initials name={selected} />}
        <input
          ref={inputRef}
          id={id}
          list={id + '-options'}
          placeholder={placeholder || 'Buscar o escribir un nombre'}
          name={name}
          value={selected}
          required={required}
          maxLength={max}
          autoComplete="off"
          onFocus={() => onFocusChange?.(true)}
          onBlur={() => onFocusChange?.(false)}
          onChange={(e) => {
            set(e.target.value);
            onChange?.(e.target.value);
          }}
        />
      </div>
      <datalist id={id + '-options'}>
        {options.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
    </div>
  );
}
