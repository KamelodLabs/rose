'use client';

import type { CSSProperties, ReactNode } from 'react';
import { addDays, isIsoDate } from '../lib/calendar';
import type { DetailValues } from '../model/import-state';
import { DateSummary } from './date-summary';
import { MonthCalendar } from './month-calendar';

/** Where a part comes in as the step rises: the `rise` utility staggers by it. */
function rise(order: number): CSSProperties {
  return { '--rise': order } as CSSProperties;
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
  /** Names a hidden input, for a form that sends the date itself. */
  name?: string;
  /** The form's other fields, stacked over the date's summary, beside the calendar. */
  children?: ReactNode;
};

/**
 * The program's start date, picked without typing: a month always open beside the form's other
 * fields, and under them the program in dates, its first and last day with its length between
 * them, and today and the next Mondays a click away.
 */
export function StartDateField({
  value,
  onChange,
  today,
  origin = null,
  days = null,
  name,
  children,
}: StartDateFieldProps) {
  const picked = isIsoDate(value) ? value : '';
  const until = picked && days !== null ? addDays(picked, days - 1) : null;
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
        />
      </div>
      <div className="rise min-w-0" style={rise(2)}>
        <MonthCalendar
          label="Fecha de inicio"
          value={picked}
          today={today}
          until={until}
          onPick={onChange}
        />
      </div>
      {name ? <input type="hidden" name={name} value={picked} /> : null}
    </div>
  );
}
