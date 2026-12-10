'use client';

import type { CSSProperties, ReactNode } from 'react';
import { Icon } from '@/shared/ui/icon';
import {
  chipDate,
  longDate,
  monthTicks,
  nextMondays,
  partsOf,
  type DateParts,
} from '../lib/calendar';
import type { DetailValues } from '../model/import-state';
import { formatDays } from '../model/program-format';
import { Chip } from './chip';

const ORIGINS: Record<NonNullable<DetailValues['dateFrom']>, string> = {
  archivo: 'Tomada del archivo.',
  vigente: 'La de la revisión vigente.',
};

/** At most this many month names under the grain; the other months keep only their tick. */
const NAMED_TICKS = 6;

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

/** What a page that hands the calendar its end says it does. */
const TILE_TITLES: Record<DateEnd, string> = {
  start: 'Cambiar el inicio',
  end: 'Cambiar el fin',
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
  /** With it, the page is a button that hands the calendar this end. */
  onPress: (() => void) | null;
  pressed: boolean;
};

/**
 * A day as a calendar page that turns over to each new day; with none yet, the start's page shows
 * the calendar, the end's a dash. When the calendar may pick either end, the page is a button: the
 * end in hand is outlined in Glacial, the other carries a pencil.
 */
function DateTile({ kind, label, iso, onPress, pressed }: TileProps) {
  const parts = iso ? partsOf(iso) : null;
  const body: ReactNode = (
    <>
      <span aria-hidden="true" className="date-tile__label">
        {label}
        {onPress && !pressed ? <Icon name="pencil" size={11} className="date-tile__edit" /> : null}
      </span>
      <span key={iso || 'none'} aria-hidden="true" className="date-tile__page">
        <TileFace kind={kind} parts={parts} />
      </span>
      <span className="sr-only">{`${label}: ${iso ? longDate(iso) : 'sin elegir'}.`}</span>
    </>
  );
  const shared = { 'data-kind': kind, 'data-empty': parts ? undefined : '' };
  if (!onPress) {
    return (
      <div className="date-tile" {...shared}>
        {body}
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={TILE_TITLES[kind]}
      onClick={onPress}
      className="date-tile"
      {...shared}
    >
      {body}
    </button>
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

type StartHintProps = { picked: string; origin: DetailValues['dateFrom']; stretchable: boolean };

/** Where the day proposed came from; with none, what to do; once picked, that the end moves. */
function StartHint({ picked, origin, stretchable }: StartHintProps) {
  if (!picked) return <Hint need>Elige el día en que arranca la obra.</Hint>;
  if (origin) return <Hint>{ORIGINS[origin]}</Hint>;
  return stretchable ? <Hint>Toca el fin para alargar o acortar el programa.</Hint> : null;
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
  today: string;
  onPick: (iso: string) => void;
  /** Set when the end may be picked too. */
  ends?: DateEnds | null;
};

type FootProps = Pick<DateSummaryProps, 'picked' | 'origin' | 'today' | 'onPick'> & {
  days: number;
  ends: DateEnds | null;
};

/** What the end in hand offers: for the start, its hint and days; for the end, the lengths. */
function SummaryFoot({ picked, origin, today, onPick, days, ends }: FootProps) {
  if (ends?.editing === 'end') {
    return (
      <div key="end" className="date-sum__foot">
        <Hint>
          {picked
            ? 'Al mover el fin, cada actividad se alarga o se acorta en proporción; el inicio se queda.'
            : `Elige el fin y el inicio se calcula con sus ${formatDays(days)}.`}
        </Hint>
        <QuickEnds days={days} control={ends.control} />
      </div>
    );
  }
  return (
    <div key="start" className="date-sum__foot">
      <StartHint picked={picked} origin={origin} stretchable={ends !== null} />
      <QuickDates today={today} value={picked} onPick={onPick} />
    </div>
  );
}

type EndProps = { picked: string; until: string | null; days: number; ends: DateEnds | null };

/** The program's length and its last day's page, with what the length is in words. */
function SummaryEnd({ picked, until, days, ends }: EndProps) {
  const delta = ends ? days - ends.control.fileDays : 0;
  return (
    <>
      <DateLink start={picked} until={until} days={days} delta={delta} />
      <DateTile
        kind="end"
        label="Fin"
        iso={until ?? ''}
        onPress={ends ? () => ends.onEditing('end') : null}
        pressed={ends?.editing === 'end'}
      />
      <span className="sr-only">{lengthText(days, delta)}</span>
    </>
  );
}

type RowProps = Omit<EndProps, 'days'> & { days: number | null };

/** The first day's page and, once the program's length is known, its length and last day. */
function SummaryRow({ picked, until, days, ends }: RowProps) {
  return (
    <div aria-live="polite" className="date-sum__row">
      <DateTile
        kind="start"
        label="Inicio"
        iso={picked}
        onPress={ends ? () => ends.onEditing('start') : null}
        pressed={ends?.editing === 'start'}
      />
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
 * length between them; where the day came from, or that one is missing; and the days a click away.
 * With `ends`, either page hands the calendar its end: moving the end stretches the program, and
 * the lengths a deadline usually takes are a click away. Without the program's length, the start's
 * page stands with the day in words.
 */
export function DateSummary({
  picked,
  until,
  days,
  origin,
  today,
  onPick,
  ends = null,
}: DateSummaryProps) {
  return (
    <div className="date-sum" data-picked={picked ? '' : undefined}>
      <SummaryRow picked={picked} until={until} days={days} ends={ends} />
      <SummaryFoot
        picked={picked}
        origin={origin}
        today={today}
        onPick={onPick}
        days={days ?? 0}
        ends={ends}
      />
    </div>
  );
}
