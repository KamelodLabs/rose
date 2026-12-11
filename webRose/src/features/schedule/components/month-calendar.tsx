'use client';

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Icon } from '@/shared/ui/icon';
import {
  addDays,
  addMonths,
  bandsOf,
  cellOf,
  firstOf,
  longDate,
  monthGrid,
  monthLabel,
  monthName,
  monthOf,
  sameMonth,
  shiftMonth,
  shortMonth,
  weekdayOf,
  WEEKDAYS,
  type DayRange,
  type Month,
} from '../lib/calendar';

/** A part's place or order, read by globals.css. */
function vars(values: Record<string, number>): CSSProperties {
  return values as CSSProperties;
}

/** Months since year 0, to tell which way the calendar moved. */
function order({ year, month }: Month): number {
  return year * 12 + month;
}

/** Where a key moves the focused day: a day, a week, the week's ends, a month, or a year. */
const MOVES: Record<string, (iso: string, shift: boolean) => string> = {
  ArrowLeft: (iso) => addDays(iso, -1),
  ArrowRight: (iso) => addDays(iso, 1),
  ArrowUp: (iso) => addDays(iso, -7),
  ArrowDown: (iso) => addDays(iso, 7),
  Home: (iso) => addDays(iso, -weekdayOf(iso)),
  End: (iso) => addDays(iso, 6 - weekdayOf(iso)),
  PageUp: (iso, shift) => addMonths(iso, shift ? -12 : -1),
  PageDown: (iso, shift) => addMonths(iso, shift ? 12 : 1),
};

/** The other end of the program, ringed, and what it is called after its date. */
export type CalendarMark = { iso: string; label: string };

type SpanProps = { grid: string[][]; view: Month; span: DayRange | null };

/**
 * The program's span over the month, from its first day to its last: a band per week, like the
 * Gantt's bars, growing from its start one week after another, and again whenever the span
 * changes. Where it goes on into the month before or after, it fades out at the month's edge.
 */
function Span({ grid, view, span }: SpanProps) {
  if (!span) return null;
  return (
    <span key={`${span.from}:${span.to}`} aria-hidden="true" className="cal-span">
      {bandsOf(grid, view, span).map((band, index) => (
        <i
          key={band.row}
          data-starts={band.starts ? '' : undefined}
          data-ends={band.ends ? '' : undefined}
          data-before={band.before ? '' : undefined}
          data-after={band.after ? '' : undefined}
          style={vars({ '--row': band.row, '--from': band.from, '--to': band.to, '--k': index })}
        />
      ))}
    </span>
  );
}

/**
 * The day picked: a Glacial disc under its number. It pops in where it first shows, then slides
 * to every other day picked in the month, popping again as it lands.
 */
function Disc({ grid, value, view }: { grid: string[][]; value: string; view: Month }) {
  const at = value && sameMonth(monthOf(value), view) ? cellOf(grid, value) : null;
  if (!at) return null;
  return (
    <span
      aria-hidden="true"
      className="cal-disc"
      style={vars({ '--row': at.row, '--col': at.col })}
    >
      <i key={value} />
    </span>
  );
}

type DayProps = {
  iso: string;
  /** Its place on the grid, to bring the days in one after another. */
  index: number;
  value: string;
  today: string;
  mark: CalendarMark | null;
  /** Out of reach: before the earliest day that may be picked. */
  off: boolean;
  tabbable: boolean;
  /** What picking it makes the day, popped over it under the pointer or the keyboard. */
  tag?: string | null;
  onPick: (iso: string) => void;
};

/**
 * A day of the month: past days are quieter, today has a Glacial grain, the program's other end a
 * ring; under the pointer or the keyboard, it says what picking it makes it. Days out of reach are
 * faint and do not answer.
 */
function Day({ iso, index, value, today, mark, off, tabbable, tag, onPick }: DayProps) {
  const marked = iso === mark?.iso;
  return (
    <span role="gridcell" className="cal-cell">
      <button
        type="button"
        data-iso={iso}
        disabled={off}
        tabIndex={tabbable ? 0 : -1}
        aria-pressed={iso === value}
        aria-current={iso === today ? 'date' : undefined}
        aria-label={marked ? `${longDate(iso)}, ${mark.label}` : longDate(iso)}
        data-past={iso < today ? '' : undefined}
        data-mark={marked ? '' : undefined}
        onClick={() => onPick(iso)}
        className="cal-day numeric"
        style={vars({ '--i': index })}
      >
        {Number(iso.slice(8))}
        {tag ? (
          <span aria-hidden="true" className="cal-day__tag">
            {tag}
          </span>
        ) : null}
      </button>
    </span>
  );
}

type DaysProps = {
  view: Month;
  value: string;
  today: string;
  span: DayRange | null;
  mark: CalendarMark | null;
  min: string | null;
  /** The day that takes the keyboard's focus. */
  focus: string;
  dir: number;
  tag?: string | null;
  onPick: (iso: string) => void;
  onKey: (event: KeyboardEvent<HTMLDivElement>) => void;
};

/**
 * The month's six weeks, from Monday. The days around it fill the first and last weeks, faint and
 * out of reach, so every month takes the same room; the days come in from the side it moved from.
 */
function Days({ view, value, today, span, mark, min, focus, dir, tag, onPick, onKey }: DaysProps) {
  const grid = monthGrid(view);
  const tabbable = atLeast(sameMonth(monthOf(focus), view) ? focus : firstOf(view), min);
  return (
    <div
      role="grid"
      aria-label={monthLabel(view)}
      data-dir={dir < 0 ? 'back' : 'forward'}
      onKeyDown={onKey}
      className="cal-days"
    >
      <div role="row" className="cal-row">
        {WEEKDAYS.map(([letter, name]) => (
          <span key={name} role="columnheader" aria-label={name} className="cal-weekday">
            {letter}
          </span>
        ))}
      </div>
      <div role="rowgroup" className="cal-weeks">
        <Span grid={grid} view={view} span={span} />
        <Disc grid={grid} value={value} view={view} />
        {grid.map((week, row) => (
          <div role="row" key={week[0]} className="cal-row">
            {week.map((iso, col) =>
              sameMonth(monthOf(iso), view) ? (
                <Day
                  key={iso}
                  iso={iso}
                  index={row * 7 + col}
                  value={value}
                  today={today}
                  mark={mark}
                  off={min !== null && iso < min}
                  tabbable={iso === tabbable}
                  tag={tag}
                  onPick={onPick}
                />
              ) : (
                <span role="gridcell" key={iso} className="cal-cell">
                  <span
                    aria-hidden="true"
                    className="cal-day cal-day--out numeric"
                    style={vars({ '--i': row * 7 + col })}
                  >
                    {Number(iso.slice(8))}
                  </span>
                </span>
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

type MonthsProps = {
  view: Month;
  today: string;
  /** The day picked, or `''`: its month is set in Glacial. */
  value: string;
  onPick: (month: number) => void;
};

/**
 * The year's months, to jump to one far from today in a click: the month in view is boxed, the
 * picked day's month set in Glacial, and today's month has its grain.
 */
function Months({ view, today, value, onPick }: MonthsProps) {
  const now = monthOf(today);
  const picked = value ? monthOf(value) : null;
  return (
    <div role="group" aria-label={`Meses de ${view.year}`} className="cal-months">
      {Array.from({ length: 12 }, (_, month) => {
        const at = { year: view.year, month };
        return (
          <button
            key={month}
            type="button"
            aria-pressed={month === view.month}
            aria-current={sameMonth(now, at) ? 'date' : undefined}
            data-picked={picked && sameMonth(picked, at) ? '' : undefined}
            onClick={() => onPick(month)}
            className="cal-month"
            style={vars({ '--i': month })}
          >
            {shortMonth(month)}
          </button>
        );
      })}
    </div>
  );
}

type HeadProps = {
  view: Month;
  months: boolean;
  dir: number;
  onMonths: () => void;
  onStep: (delta: number) => void;
};

/**
 * The month in view, its name set apart from its year, sliding in from the way it moved; it opens
 * the year's months. The arrows step a month, or a year while the months are open.
 */
function Head({ view, months, dir, onMonths, onStep }: HeadProps) {
  const unit = months ? 'Año' : 'Mes';
  return (
    <div className="cal-head">
      <button
        type="button"
        aria-expanded={months}
        aria-label={`Elegir mes: ${months ? view.year : monthLabel(view)}`}
        onClick={onMonths}
        className="cal-title"
      >
        <span
          key={months ? view.year : order(view)}
          data-dir={dir < 0 ? 'back' : undefined}
          className="cal-title__text odometer"
        >
          {months ? null : <span className="cal-title__month">{monthName(view)}</span>}
          <span className="cal-title__year numeric">{view.year}</span>
        </span>
        <Icon name="chevron-down" size={14} className="cal-title__chevron" />
      </button>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={`${unit} anterior`}
          onClick={() => onStep(-1)}
          className="cal-nav"
        >
          <Icon name="chevron-left" size={16} />
        </button>
        <button
          type="button"
          aria-label={`${unit} siguiente`}
          onClick={() => onStep(1)}
          className="cal-nav"
        >
          <Icon name="chevron-right" size={16} />
        </button>
      </div>
    </div>
  );
}

type CalendarProps = {
  /** Names the calendar for assistive tech. */
  label: string;
  /** The day picked, or `''`. */
  value: string;
  today: string;
  /** The program's days, laid as its span; `null` without them. */
  span?: DayRange | null;
  /** The program's other end, ringed; `null` without one. */
  mark?: CalendarMark | null;
  /** The earliest day that may be picked; `null` for any. */
  min?: string | null;
  /** What picking a day makes it, said over the day under the pointer; `null` for nothing. */
  tag?: string | null;
  /** Over the month, inside its box: what a day picked on it sets. */
  header?: ReactNode;
  onPick: (iso: string) => void;
};

/** `iso`, or `min` when it comes before it. */
function atLeast(iso: string, min: string | null): string {
  return min !== null && iso < min ? min : iso;
}

/**
 * A month, always open, to pick a day in a click: weeks from Monday, the day picked under a
 * Glacial disc, the program's span laid week by week, its other end ringed; days before `min` are
 * out of reach, and the day under the pointer says what picking it makes it (`tag`). A day picked
 * elsewhere brings its month into view. The arrows move by day and week, Home and End to the
 * week's ends, Page Up and Down by month (with Shift, by year); the title opens the year's months
 * to jump far in a click. Over it, `header` says what a day picked on it sets.
 */
export function MonthCalendar({
  label,
  value,
  today,
  span = null,
  mark = null,
  min = null,
  tag,
  header,
  onPick,
}: CalendarProps) {
  const [view, setView] = useState<Month>(() => monthOf(value || today));
  const [focus, setFocus] = useState(value || today);
  const [dir, setDir] = useState(1);
  const [months, setMonths] = useState(false);
  const [followed, setFollowed] = useState(value);
  const moved = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    box.current?.querySelector<HTMLButtonElement>(`[data-iso="${focus}"]`)?.focus();
  }, [focus, view]);

  function show(next: Month) {
    setDir(order(next) >= order(view) ? 1 : -1);
    setView(next);
  }

  // From the month shown when it runs, so quick clicks add up.
  function step(delta: number) {
    setDir(delta > 0 ? 1 : -1);
    setView((shown) => shiftMonth(shown, months ? delta * 12 : delta));
  }

  // Adjusted while rendering, so the day a suggestion picked is in view on its first frame.
  if (value !== followed) {
    setFollowed(value);
    if (value) {
      setFocus(value);
      setMonths(false);
      if (!sameMonth(monthOf(value), view)) show(monthOf(value));
    }
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const move = MOVES[event.key];
    if (!move) return;
    event.preventDefault();
    const from = event.target instanceof HTMLElement ? event.target.dataset.iso : undefined;
    const next = atLeast(move(from ?? focus, event.shiftKey), min);
    moved.current = true;
    setFocus(next);
    if (!sameMonth(monthOf(next), view)) show(monthOf(next));
  }

  return (
    <div ref={box} role="group" aria-label={label} className="cal">
      {header}
      <Head
        view={view}
        months={months}
        dir={dir}
        onMonths={() => setMonths((open) => !open)}
        onStep={step}
      />
      <div className="cal-body">
        {months ? (
          <Months
            key={view.year}
            view={view}
            today={today}
            value={value}
            onPick={(month) => {
              show({ year: view.year, month });
              setMonths(false);
            }}
          />
        ) : (
          <Days
            key={order(view)}
            view={view}
            value={value}
            today={today}
            span={span}
            mark={mark}
            min={min}
            focus={focus}
            dir={dir}
            tag={tag}
            onPick={onPick}
            onKey={onKey}
          />
        )}
      </div>
    </div>
  );
}
