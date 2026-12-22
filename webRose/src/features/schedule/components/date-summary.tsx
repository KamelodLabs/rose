'use client';

import type { CSSProperties, ReactNode } from 'react';
import { Icon } from '@/shared/ui/icon';
import { longDate, monthTicks, partsOf, type DateParts } from '../lib/calendar';
import type { DetailValues } from '../model/import-state';
import { formatDays } from '../model/program-format';
import { Chip } from '@/shared/ui/chip';

const ORIGINS: Record<NonNullable<DetailValues['dateFrom']>, string> = {
  archivo: 'Tomada del archivo.',
  vigente: 'La de la revisión vigente.',
};

/** At most this many month names under the grain; the other months keep only their tick. */
const NAMED_TICKS = 4;

/** The days an end chip adds to the file's, as a deadline is usually stretched. */
const EXTENSIONS = [7, 15, 30];

/** Which end of the program the calendar picks. */
export type DateEnd = 'start' | 'end';

/** Moving the program's end: its file's length, the fewest days it may take, and the change. */
export type EndControl = {
  /** Days from the first day to the last activity, as the file has them. */
  fileDays: number;
  /** The fewest days the program may be shrunk to. */
  shortest: number;
  /** The program's new length; `null` for the file's. */
  onDays: (days: number | null) => void;
};

/** A page's face: the month and year on its band, the day large, the weekday; with none, a mark. */
function TileFace({ kind, parts }: { kind: DateEnd; parts: DateParts | null }) {
  if (!parts) {
    return kind === 'start' ? (
      <Icon name="calendar" size={22} play />
    ) : (
      <span className="date-tile__none">—</span>
    );
  }
  return (
    <>
      <span className="date-tile__band">
        {parts.month} {parts.year}
      </span>
      <span className="date-tile__day numeric">{parts.day}</span>
      <span className="date-tile__weekday">{parts.weekday}</span>
    </>
  );
}

type TileProps = {
  kind: DateEnd;
  label: string;
  iso: string;
  /** The end the calendar picks: its name is set in Glacial, as the switch over the month has it. */
  active: boolean;
};

/**
 * A day as a calendar page that turns over to each new day; with none yet, the start's page shows
 * the calendar, the end's a dash. The switch over the month picks which end the calendar sets; the
 * page of that end has its name in Glacial.
 */
function DateTile({ kind, label, iso, active }: TileProps) {
  const parts = iso ? partsOf(iso) : null;
  return (
    <div
      className="date-tile"
      data-kind={kind}
      data-empty={parts ? undefined : ''}
      data-active={active ? '' : undefined}
    >
      <span aria-hidden="true" className="date-tile__label">
        {label}
      </span>
      <span key={iso || 'none'} aria-hidden="true" className="date-tile__page">
        <TileFace kind={kind} parts={parts} />
      </span>
      <span className="sr-only">{`${label}: ${iso ? longDate(iso) : 'sin elegir'}.`}</span>
    </div>
  );
}

type LinkProps = { start: string; until: string | null; days: number; delta: number };

/**
 * The program's length between its first and last day: a line of grain that, once there is a
 * start, runs from one page to the other in Glacial, each month it crosses popping up as it gets
 * there, again whenever either end moves. Stretched, its days carry how many it gained or lost.
 */
function DateLink({ start, until, days, delta }: LinkProps) {
  const ticks = start && until ? monthTicks(start, until) : [];
  const every = Math.max(1, Math.ceil(ticks.length / NAMED_TICKS));
  return (
    <div key={`${start}:${until ?? ''}`} aria-hidden="true" className="date-link">
      <span className="date-link__days numeric">
        <span>{formatDays(days)}</span>
        {delta !== 0 ? (
          <span className="date-link__delta">
            {delta > 0 ? '+' : '−'}
            {Math.abs(delta)}
          </span>
        ) : null}
      </span>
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

/** The program's length in words, and how far it moved from its file's. */
function lengthText(days: number, delta: number): string {
  if (delta === 0) return `Dura ${formatDays(days)}.`;
  const more = delta > 0 ? 'más' : 'menos';
  return `Dura ${formatDays(days)}, ${formatDays(Math.abs(delta))} ${more} que el archivo.`;
}

function Hint({ need = false, children }: { need?: boolean; children: ReactNode }) {
  return (
    <p data-need={need ? '' : undefined} className="field__hint">
      <span className="field__hint-dot" aria-hidden="true" />
      {children}
    </p>
  );
}

/** The lengths offered in a click: the file's, and a week, a fortnight and a month more. */
function QuickEnds({ days, control }: { days: number; control: EndControl }) {
  const { fileDays, onDays } = control;
  return (
    <div role="group" aria-label="Plazos sugeridos" className="flex flex-wrap gap-1.5">
      <Chip
        pressed={days === fileDays}
        order={0}
        title={formatDays(fileDays)}
        onClick={() => onDays(null)}
      >
        Como el archivo
      </Chip>
      {EXTENSIONS.map((extra, index) => (
        <Chip
          key={extra}
          pressed={days === fileDays + extra}
          order={index + 1}
          title={formatDays(fileDays + extra)}
          onClick={() => onDays(fileDays + extra)}
        >
          +{extra} días
        </Chip>
      ))}
    </div>
  );
}

/** Picking either end of the program: which one the calendar has, and moving the end. */
export type DateEnds = {
  editing: DateEnd;
  onEditing: (end: DateEnd) => void;
  control: EndControl;
};

type DateSummaryProps = {
  /** The day picked, or `''`. */
  picked: string;
  /** The program's last day from the day picked; `null` until both are known. */
  until: string | null;
  /** How many days the program runs to its last activity; `null` when unknown. */
  days: number | null;
  /** Where the day picked came from, while nobody changed it. */
  origin: DetailValues['dateFrom'];
  /** Set when the end may be picked too. */
  ends?: DateEnds | null;
};

type FootProps = Pick<DateSummaryProps, 'picked' | 'origin'> & {
  days: number;
  ends: DateEnds | null;
};

/**
 * What is worth a word under the pages, and nothing else: with the end in hand, that the program
 * stretches in proportion (or, without a start, how it is found) and the lengths a click away; with
 * the start, that it is missing, or where the day proposed came from.
 */
function SummaryFoot({ picked, origin, days, ends }: FootProps) {
  if (ends?.editing === 'end') {
    return (
      <div key="end" className="date-sum__foot">
        <Hint>
          {picked
            ? 'Cada actividad se alarga o se acorta en proporción.'
            : `Elige el fin y el inicio se calcula con sus ${formatDays(days)}.`}
        </Hint>
        <QuickEnds days={days} control={ends.control} />
      </div>
    );
  }
  if (!picked) {
    return (
      <div key="need" className="date-sum__foot">
        <Hint need>Elige en el calendario el día en que arranca la obra.</Hint>
      </div>
    );
  }
  return origin ? (
    <div key="origin" className="date-sum__foot">
      <Hint>{ORIGINS[origin]}</Hint>
    </div>
  ) : null;
}

type EndProps = { picked: string; until: string | null; days: number; ends: DateEnds | null };

/** The program's length and its last day's page, with what the length is in words. */
function SummaryEnd({ picked, until, days, ends }: EndProps) {
  const delta = ends ? days - ends.control.fileDays : 0;
  return (
    <>
      <DateLink start={picked} until={until} days={days} delta={delta} />
      <DateTile kind="end" label="Fin" iso={until ?? ''} active={ends?.editing === 'end'} />
      <span className="sr-only">{lengthText(days, delta)}</span>
    </>
  );
}

type RowProps = Omit<EndProps, 'days'> & { days: number | null };

/** The first day's page and, once the program's length is known, its length and last day. */
function SummaryRow({ picked, until, days, ends }: RowProps) {
  return (
    <div aria-live="polite" className="date-sum__row">
      <DateTile kind="start" label="Inicio" iso={picked} active={ends?.editing !== 'end'} />
      {days === null ? (
        <p key={picked || 'none'} aria-hidden="true" className="date-sum__words odometer">
          {picked ? longDate(picked) : 'Sin elegir'}
        </p>
      ) : (
        <SummaryEnd picked={picked} until={until} days={days} ends={ends} />
      )}
    </div>
  );
}

/**
 * The program in dates, at a glance: its first and last day as calendar pages, the grain of its
 * length between them, and under them only what is worth a word: that the start is missing, where
 * it came from, or, with the end in hand, that the program stretches and the lengths a deadline
 * usually takes. Without the program's length, the start's page stands with the day in words.
 */
export function DateSummary({ picked, until, days, origin, ends = null }: DateSummaryProps) {
  return (
    <div className="date-sum" data-picked={picked ? '' : undefined}>
      <SummaryRow picked={picked} until={until} days={days} ends={ends} />
      <SummaryFoot picked={picked} origin={origin} days={days ?? 0} ends={ends} />
    </div>
  );
}
