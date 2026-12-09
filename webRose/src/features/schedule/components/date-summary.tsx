'use client';

import type { CSSProperties } from 'react';
import { Icon } from '@/shared/ui/icon';
import { chipDate, longDate, monthTicks, nextMondays, partsOf } from '../lib/calendar';
import type { DetailValues } from '../model/import-state';
import { formatDays } from '../model/program-format';
import { Chip } from './chip';

const ORIGINS: Record<NonNullable<DetailValues['dateFrom']>, string> = {
  archivo: 'Tomada del archivo.',
  vigente: 'La de la revisión vigente.',
};

/** At most this many month names under the grain; the other months keep only their tick. */
const NAMED_TICKS = 6;

type TileProps = { kind: 'start' | 'end'; label: string; iso: string };

/**
 * A day as a calendar page: the month and year on its band, the day large, the weekday under it.
 * It turns over to each new day; with none yet, the start's page shows the calendar, the end's a
 * dash.
 */
function DateTile({ kind, label, iso }: TileProps) {
  const parts = iso ? partsOf(iso) : null;
  const blank =
    kind === 'start' ? (
      <Icon name="calendar" size={22} play />
    ) : (
      <span className="date-tile__none">—</span>
    );
  return (
    <div className="date-tile" data-kind={kind} data-empty={parts ? undefined : ''}>
      <span aria-hidden="true" className="date-tile__label">
        {label}
      </span>
      <span key={iso || 'none'} aria-hidden="true" className="date-tile__page">
        {parts ? (
          <>
            <span className="date-tile__band">
              {parts.month} {parts.year}
            </span>
            <span className="date-tile__day numeric">{parts.day}</span>
            <span className="date-tile__weekday">{parts.weekday}</span>
          </>
        ) : (
          blank
        )}
      </span>
      <span className="sr-only">{`${label}: ${iso ? longDate(iso) : 'sin elegir'}.`}</span>
    </div>
  );
}

type LinkProps = { start: string; until: string | null; days: number };

/**
 * The program's length between its first and last day: a line of grain that, once there is a
 * start, runs from one page to the other in Glacial, each month it crosses popping up as it gets
 * there.
 */
function DateLink({ start, until, days }: LinkProps) {
  const ticks = start && until ? monthTicks(start, until) : [];
  const every = Math.max(1, Math.ceil(ticks.length / NAMED_TICKS));
  return (
    <div key={start || 'none'} aria-hidden="true" className="date-link">
      <span className="date-link__days numeric">{formatDays(days)}</span>
      <span className="date-link__track" />
      {start ? <span className="date-link__lit" /> : null}
      {ticks.map((tick, index) => (
        <span
          key={tick.iso}
          className="date-link__tick"
          style={{ '--at': tick.at } as CSSProperties}
        >
          {index % every === 0 ? <span>{tick.label}</span> : null}
        </span>
      ))}
    </div>
  );
}

/** Where the day proposed came from, or, with none, what to do. */
function DateHint({ picked, origin }: { picked: string; origin: DetailValues['dateFrom'] }) {
  if (picked && !origin) return null;
  return (
    <p
      key={picked ? 'origen' : 'falta'}
      data-need={picked ? undefined : ''}
      className="field__hint"
    >
      <span className="field__hint-dot" aria-hidden="true" />
      {origin ? ORIGINS[origin] : 'Elige el día en que arranca la obra.'}
    </p>
  );
}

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

type DateSummaryProps = {
  /** The day picked, or `''`. */
  picked: string;
  /** The program's last day from the day picked; `null` until both are known. */
  until: string | null;
  /** How many days the program runs to its last activity; `null` when unknown. */
  days: number | null;
  /** Where the day picked came from, while nobody changed it. */
  origin: DetailValues['dateFrom'];
  today: string;
  onPick: (iso: string) => void;
};

/**
 * The program in dates, at a glance: its first and last day as calendar pages, the grain of its
 * length between them; where the day came from, or that one is missing; and the days a click away.
 * Without the program's length, the start's page stands with the day in words.
 */
export function DateSummary({ picked, until, days, origin, today, onPick }: DateSummaryProps) {
  return (
    <div className="date-sum" data-picked={picked ? '' : undefined}>
      <div aria-live="polite" className="date-sum__row">
        <DateTile kind="start" label="Inicio" iso={picked} />
        {days === null ? (
          <p key={picked || 'none'} aria-hidden="true" className="date-sum__words odometer">
            {picked ? longDate(picked) : 'Sin elegir'}
          </p>
        ) : (
          <>
            <DateLink start={picked} until={until} days={days} />
            <DateTile kind="end" label="Fin" iso={until ?? ''} />
          </>
        )}
      </div>
      <div className="date-sum__foot">
        <DateHint picked={picked} origin={origin} />
        <QuickDates today={today} value={picked} onPick={onPick} />
      </div>
    </div>
  );
}
