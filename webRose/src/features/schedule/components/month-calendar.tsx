'use client';

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Icon } from '@/shared/ui/icon';
import {
  addDays,
  addMonths,
  isIsoDate,
  longDate,
  monthLabel,
  monthOf,
  sameMonth,
  shiftMonth,
  shortMonth,
  weekdayOf,
  WEEKDAYS,
  weeksOf,
  type Month,
} from '../lib/calendar';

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

/** How a day sits in the program's span: its first day, its last, or one between. */
function spanOf(
  iso: string,
  from: string,
  until: string | null,
): 'start' | 'end' | 'in' | undefined {
  if (!until || iso < from || iso > until) return undefined;
  if (iso === from) return 'start';
  return iso === until ? 'end' : 'in';
}

type DaysProps = {
  view: Month;
  value: string;
  today: string;
  until: string | null;
  /** The day that takes the keyboard's focus. */
  focus: string;
  dir: number;
  onPick: (iso: string) => void;
  onKey: (event: KeyboardEvent<HTMLDivElement>) => void;
};

/** The month's days, a week a row; they come in one after another, from where the month moved. */
function Days({ view, value, today, until, focus, dir, onPick, onKey }: DaysProps) {
  const weeks = weeksOf(view);
  const tabbable = sameMonth(monthOf(focus), view) ? focus : (weeks.flat().find(Boolean) ?? focus);
  return (
    <div
      role="grid"
      aria-label={monthLabel(view)}
      data-dir={dir < 0 ? 'back' : 'forward'}
      onKeyDown={onKey}
      className="cal-grid"
    >
      <div role="row" className="cal-row">
        {WEEKDAYS.map(([letter, name]) => (
          <span key={name} role="columnheader" aria-label={name} className="cal-weekday">
            {letter}
          </span>
        ))}
      </div>
      {weeks.map((week, row) => (
        <div role="row" key={week.find(Boolean) ?? row} className="cal-row">
          {week.map((iso, column) =>
            iso ? (
              <span
                role="gridcell"
                key={iso}
                className="cal-cell"
                data-span={spanOf(iso, value, until)}
              >
                <button
                  type="button"
                  data-iso={iso}
                  tabIndex={iso === tabbable ? 0 : -1}
                  aria-pressed={iso === value}
                  aria-current={iso === today ? 'date' : undefined}
                  aria-label={longDate(iso)}
                  onClick={() => onPick(iso)}
                  className="cal-day numeric"
                  style={{ '--i': row * 7 + column } as CSSProperties}
                >
                  {Number(iso.slice(8))}
                </button>
              </span>
            ) : (
              <span role="gridcell" key={`blank-${column}`} className="cal-cell" />
            ),
          )}
        </div>
      ))}
    </div>
  );
}

/** The year's months, to jump to one far from today in a click. */
function Months({ view, onPick }: { view: Month; onPick: (month: number) => void }) {
  return (
    <div role="group" aria-label={`Meses de ${view.year}`} className="cal-months">
      {Array.from({ length: 12 }, (_, month) => (
        <button
          key={month}
          type="button"
          aria-pressed={month === view.month}
          onClick={() => onPick(month)}
          className="cal-month"
          style={{ '--i': month } as CSSProperties}
        >
          {shortMonth(month)}
        </button>
      ))}
    </div>
  );
}

type CalendarProps = {
  id: string;
  /** The day picked, or `''`. */
  value: string;
  today: string;
  /** The program's last day from the day picked, to shade its span; `null` without one. */
  until: string | null;
  onPick: (iso: string) => void;
  onClose: () => void;
};

/**
 * A month to pick a day from, weeks from Monday: today has a Glacial dot, the day picked is
 * filled, and the program's span from it is shaded to its last day. The arrows move by day and
 * week, Home and End to the week's ends, Page Up and Down by month (with Shift, by year), Escape
 * closes; the title opens the year's months to jump far in a click.
 */
export function MonthCalendar({ id, value, today, until, onPick, onClose }: CalendarProps) {
  const start = isIsoDate(value) ? value : today;
  const [view, setView] = useState<Month>(() => monthOf(start));
  const [focus, setFocus] = useState(start);
  const [dir, setDir] = useState(1);
  const [months, setMonths] = useState(false);
  const moved = useRef(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    box.current?.querySelector<HTMLButtonElement>(`[data-iso="${focus}"]`)?.focus();
  }, [focus, view]);

  function show(next: Month) {
    setDir(next.year * 12 + next.month >= view.year * 12 + view.month ? 1 : -1);
    setView(next);
  }

  function step(delta: number) {
    show(shiftMonth(view, months ? delta * 12 : delta));
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const move = MOVES[event.key];
    if (!move) return;
    event.preventDefault();
    const next = move(focus, event.shiftKey);
    moved.current = true;
    setFocus(next);
    if (!sameMonth(monthOf(next), view)) show(monthOf(next));
  }

  return (
    <div
      ref={box}
      id={id}
      className="cal rise"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        onClose();
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label={months ? 'Año anterior' : 'Mes anterior'}
          onClick={() => step(-1)}
          className="cal-nav"
        >
          <Icon name="chevron-left" size={16} />
        </button>
        <button
          type="button"
          aria-expanded={months}
          aria-label={`Elegir mes: ${months ? view.year : monthLabel(view)}`}
          onClick={() => setMonths((open) => !open)}
          className="cal-title"
        >
          <span key={months ? view.year : `${view.year}-${view.month}`} className="odometer">
            {months ? view.year : monthLabel(view)}
          </span>
          <Icon name="chevron-down" size={14} className="cal-title__chevron" />
        </button>
        <button
          type="button"
          aria-label={months ? 'Año siguiente' : 'Mes siguiente'}
          onClick={() => step(1)}
          className="cal-nav"
        >
          <Icon name="chevron-right" size={16} />
        </button>
      </div>
      {months ? (
        <Months
          key={view.year}
          view={view}
          onPick={(month) => {
            show({ year: view.year, month });
            setMonths(false);
          }}
        />
      ) : (
        <Days
          key={`${view.year}-${view.month}`}
          view={view}
          value={value}
          today={today}
          until={until}
          focus={focus}
          dir={dir}
          onPick={onPick}
          onKey={onKey}
        />
      )}
    </div>
  );
}
