'use client';

import { useId, useRef, useState, type RefObject } from 'react';
import { Icon } from '@/shared/ui/icon';
import { addDays, chipDate, isIsoDate, longDate, nextMondays } from '../lib/calendar';
import type { DetailValues } from '../model/import-state';
import { Chip } from './chip';
import { MonthCalendar } from './month-calendar';

const ORIGINS: Record<NonNullable<DetailValues['dateFrom']>, string> = {
  archivo: 'Tomada del archivo.',
  vigente: 'La de la revisión vigente.',
};

/** The days offered in a click: today and the next three Mondays, when sites usually start. */
function QuickDates({
  today,
  value,
  onPick,
}: {
  today: string;
  value: string;
  onPick: (iso: string) => void;
}) {
  const days = [today, ...nextMondays(today, 3)];
  return (
    <div role="group" aria-label="Fechas sugeridas" className="flex flex-wrap gap-1.5">
      {days.map((iso, index) => (
        <Chip
          key={iso}
          pressed={iso === value}
          order={index}
          title={longDate(iso)}
          onClick={() => onPick(iso)}
        >
          {iso === today ? 'Hoy' : chipDate(iso)}
        </Chip>
      ))}
    </div>
  );
}

type Span = { endDay: number; totalDays: number };

type ToggleProps = {
  id: string;
  /** The day picked, or `''`. */
  picked: string;
  open: boolean;
  /** Whether a note says where the day came from. */
  described: boolean;
  button: RefObject<HTMLButtonElement | null>;
  onToggle: () => void;
};

/** The field: the day in words, sliding in as it changes, or what to do; it opens the month. */
function DateToggle({ id, picked, open, described, button, onToggle }: ToggleProps) {
  return (
    <div className="field date-field" data-open={open ? '' : undefined}>
      <span aria-hidden="true" className="field__label">
        Fecha de inicio
      </span>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-calendario`}
        aria-label={`Fecha de inicio: ${picked ? longDate(picked) : 'sin elegir'}`}
        aria-describedby={described ? `${id}-origen` : undefined}
        onClick={onToggle}
        className="date-field__toggle"
      >
        <Icon name="calendar" size={18} className="shrink-0 text-muted" />
        <span key={picked || 'none'} className="odometer min-w-0 flex-1 truncate">
          {picked ? longDate(picked) : 'Elige el día en que arranca la obra'}
        </span>
        <Icon name="chevron-down" size={16} className="date-field__chevron" />
      </button>
    </div>
  );
}

type NotesProps = {
  id: string;
  origin: DetailValues['dateFrom'];
  /** The program's last day from the day picked, and where that falls in it. */
  end: { until: string; span: Span } | null;
};

/** Where the day proposed came from, and when the program ends from the day picked. */
function DateNotes({ id, origin, end }: NotesProps) {
  return (
    <>
      {origin ? (
        <p id={`${id}-origen`} className="field__hint">
          <span className="field__hint-dot" aria-hidden="true" />
          {ORIGINS[origin]}
        </p>
      ) : null}
      {end ? (
        <p key={end.until} className="odometer text-xs text-muted">
          Termina el <span className="text-ink">{longDate(end.until)}</span> · día {end.span.endDay}{' '}
          de {end.span.totalDays}
        </p>
      ) : null}
    </>
  );
}

/** The program's last day from the day picked, with its span; `null` until both are known. */
function endOf(picked: string, span: Span | null | undefined): NotesProps['end'] {
  return picked && span ? { until: addDays(picked, span.endDay - 1), span } : null;
}

type StartDateFieldProps = {
  /** The day picked, or `''`. */
  value: string;
  onChange: (iso: string) => void;
  today: string;
  /** Where the day proposed came from, while nobody changed it. */
  origin?: DetailValues['dateFrom'];
  /** The program's last day and its length, to say when it ends from the day picked. */
  span?: Span | null;
  /** Names a hidden input, for a form that sends the date itself. */
  name?: string;
};

/**
 * The program's start date, picked without typing: the day in words and, with it, when the
 * program ends; today and the next Mondays a click away; and a month to pick any other day,
 * opened from the field. A day picked slides in where the last one was.
 */
export function StartDateField({
  value,
  onChange,
  today,
  origin = null,
  span,
  name,
}: StartDateFieldProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const picked = isIsoDate(value) ? value : '';
  const end = endOf(picked, span);
  const from = picked ? origin : null;

  function close() {
    setOpen(false);
    toggle.current?.focus();
  }

  function pick(iso: string) {
    onChange(iso);
    close();
  }

  // A suggestion keeps the focus where it is, on the suggestions.
  function suggest(iso: string) {
    onChange(iso);
    setOpen(false);
  }

  return (
    <div className="space-y-2.5">
      <DateToggle
        id={id}
        picked={picked}
        open={open}
        described={from !== null}
        button={toggle}
        onToggle={() => setOpen((shown) => !shown)}
      />
      <DateNotes id={id} origin={from} end={end} />
      <QuickDates today={today} value={picked} onPick={suggest} />
      {open ? (
        <MonthCalendar
          id={`${id}-calendario`}
          value={picked}
          today={today}
          until={end?.until ?? null}
          onPick={pick}
          onClose={close}
        />
      ) : null}
      {name ? <input type="hidden" name={name} value={picked} /> : null}
    </div>
  );
}
