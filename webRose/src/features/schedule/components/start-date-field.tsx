'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import { addDays, isIsoDate } from '../lib/calendar';
import type { DetailValues } from '../model/import-state';
import { dayOf } from '../model/program-format';
import { DateSummary, type DateEnd, type EndControl } from './date-summary';
import { EndSwitch } from './end-switch';
import { MonthCalendar } from './month-calendar';

/** Where a part comes in as the step rises: the `rise` utility staggers by it. */
function rise(order: number): CSSProperties {
  return { '--rise': order } as CSSProperties;
}

type Dates = { picked: string; until: string | null; days: number };

/** The day picked (or `''`), the program's last day from it, and the days between them. */
function datesOf(value: string, days: number | null) {
  const picked = isIsoDate(value) ? value : '';
  const until = picked && days !== null ? addDays(picked, days - 1) : null;
  return { picked, until, span: until ? { from: picked, to: until } : null };
}

/**
 * What the calendar picks for each end, and what a day under the pointer says it becomes: the
 * start, its program's end ringed; or the end, from the shortest length after the start, its start
 * ringed. Without a start, the end picked brings the start back from it by the program's days.
 */
function calendarFor(
  editing: DateEnd,
  { picked, until, days }: Dates,
  control: EndControl | null,
  onChange: (iso: string) => void,
) {
  if (editing === 'start' || !control) {
    return {
      label: 'Fecha de inicio',
      tag: 'Inicio',
      value: picked,
      mark: until ? { iso: until, label: 'termina el programa' } : null,
      min: null,
      onPick: onChange,
    };
  }
  return {
    label: 'Fecha de fin',
    tag: 'Fin',
    value: until ?? '',
    mark: picked ? { iso: picked, label: 'empieza el programa' } : null,
    min: picked ? addDays(picked, control.shortest - 1) : null,
    onPick: (iso: string) => {
      if (!picked) return onChange(addDays(iso, 1 - days));
      const next = dayOf(picked, iso);
      control.onDays(next === control.fileDays ? null : next);
    },
  };
}

type StartDateFieldProps = {
  /** The day picked, or `''`. */
  value: string;
  onChange: (iso: string) => void;
  today: string;
  /** Where the day proposed came from, while nobody changed it. */
  origin?: DetailValues['dateFrom'];
  /** How many days the program runs to its last activity, to say when it ends from the day picked. */
  days?: number | null;
  /** With it (and `days`), the end may be picked too, stretching or shrinking the program. */
  end?: EndControl | null;
  /** Names a hidden input, for a form that sends the date itself. */
  name?: string;
  /** The form's other fields, stacked over the date's summary, beside the calendar. */
  children?: ReactNode;
};

/**
 * The program's start date, picked without typing: a month always open beside the form's other
 * fields, saying over it that a day picked there is the start, and under the fields the program
 * in dates, its first and last day with its length between them, and today and the next Mondays a
 * click away. With `end`, the switch over the month or either page hands the calendar that end:
 * the end picked stretches the program to it, the start staying where it is.
 */
export function StartDateField({
  value,
  onChange,
  today,
  origin = null,
  days = null,
  end = null,
  name,
  children,
}: StartDateFieldProps) {
  const [editing, setEditing] = useState<DateEnd>('start');
  const { picked, until, span } = datesOf(value, days);
  const control = days === null ? null : end;
  const calendar = calendarFor(editing, { picked, until, days: days ?? 0 }, control, onChange);
  const ends = control ? { editing, onEditing: setEditing, control } : null;
  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] md:gap-8">
      <div className="rise flex min-w-0 flex-col gap-5" style={rise(1)}>
        {children}
        <DateSummary
          picked={picked}
          until={until}
          days={days}
          origin={picked ? origin : null}
          today={today}
          onPick={onChange}
          ends={ends}
        />
      </div>
      <div className="rise min-w-0" style={rise(2)}>
        <MonthCalendar {...calendar} today={today} span={span} header={<EndSwitch ends={ends} />} />
      </div>
      {name ? <input type="hidden" name={name} value={picked} /> : null}
    </div>
  );
}
