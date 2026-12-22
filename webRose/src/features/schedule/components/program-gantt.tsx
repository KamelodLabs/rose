'use client';

import { useState, type CSSProperties, type FocusEvent, type PointerEvent } from 'react';
import { cn } from '@/shared/lib/cn';
import {
  activityEndDay,
  isCritical,
  latestFinishDay,
  programCost,
  programmedCurve,
  type ProgramActivity,
  type ProgramCalendar,
  type WorkProgram,
} from '../model/program';
import {
  dayOf,
  floatText,
  formatDayRange,
  formatDays,
  formatMoney,
  progressText,
} from '../model/program-format';
import { CurveLayer } from './program-curve';
import { ProgramSums } from './program-sums';
import { dayEnd, dayStart, MAX_PERIOD_LABELS, minorStep, TIMELINE_GRID } from './timeline';

function describe(activity: ProgramActivity, startsOn: string | null): string {
  const range = formatDayRange(activity.startDay, activityEndDay(activity), startsOn);
  const cost = activity.cost === null ? '' : `, ${formatMoney(activity.cost)}`;
  return `${activity.name}: ${range}, ${formatDays(activity.durationDays)}. ${floatText(activity, startsOn)}${cost}.`;
}

function spanWidth(fromDay: number, toDay: number, totalDays: number): string {
  return `${dayEnd(toDay, totalDays) - dayStart(fromDay, totalDays)}%`;
}

/** Whether today falls inside the program: only once it has a start date. */
function todayIn(calendar: ProgramCalendar, today: string): number | null {
  if (!calendar.startsOn) return null;
  const day = dayOf(calendar.startsOn, today);
  return day >= 1 && day <= calendar.totalDays ? day : null;
}

/**
 * "Hoy" over the line that marks it, in a strip of its own under the periods, so it never sits on
 * a bar's percentages or on the S-curve.
 */
function TodayTag({ day, totalDays }: { day: number; totalDays: number }) {
  return (
    <div className={cn(TIMELINE_GRID, 'h-5')} aria-hidden="true">
      <div className="sticky left-0 z-[2] bg-[var(--panel)]" />
      <div />
      <div />
      <div className="relative">
        <span
          className="rise absolute bottom-1 -translate-x-1/2 rounded bg-chart-financial/15 px-1.5 text-[10px] font-medium leading-4 text-ink"
          style={{ left: `${dayStart(day, totalDays)}%` }}
        >
          Hoy
        </span>
      </div>
      <div />
    </div>
  );
}

function GanttHeader({
  calendar,
  todayDay,
}: {
  calendar: ProgramCalendar;
  todayDay: number | null;
}) {
  const stride = Math.max(1, Math.ceil(calendar.periods.length / MAX_PERIOD_LABELS));
  return (
    <div className="border-b-2 border-line">
      <div
        className={cn(
          TIMELINE_GRID,
          'text-[11px] font-semibold uppercase tracking-[0.06em] text-muted',
        )}
      >
        <div className="sticky left-0 z-[2] bg-[var(--panel)] py-3">Actividad</div>
        <div className="py-3 text-right">Duración</div>
        <div className="py-3 pr-3 text-right">Costo</div>
        <div className="relative" aria-hidden="true">
          {calendar.periods.map((period, index) => (
            <span
              key={period.label}
              className="numeric absolute inset-y-0 flex flex-col items-center justify-center gap-0.5 whitespace-nowrap border-l border-line font-mono normal-case tracking-normal text-ink"
              style={{
                left: `${dayStart(period.fromDay, calendar.totalDays)}%`,
                width: spanWidth(period.fromDay, period.toDay, calendar.totalDays),
              }}
            >
              <span>{index % stride === 0 ? period.label : ''}</span>
              {calendar.startsOn && index % stride === 0 ? (
                <span className="text-[10px] font-normal text-muted">
                  {formatDayRange(period.fromDay, period.fromDay, calendar.startsOn)}
                </span>
              ) : null}
            </span>
          ))}
        </div>
        <div className="border-l border-line py-3 pl-2">%</div>
      </div>
      {todayDay === null ? null : <TodayTag day={todayDay} totalDays={calendar.totalDays} />}
    </div>
  );
}

/** Period lines, the faint day columns between them, and today's line once the program has a date. */
function GanttGrid({ calendar, todayDay }: { calendar: ProgramCalendar; todayDay: number | null }) {
  const total = calendar.totalDays;
  const first = calendar.periods[0];
  const step = first ? minorStep(first.toDay - first.fromDay + 1) : total;
  const boundaries = new Set(calendar.periods.map((period) => period.fromDay - 1));
  const minor = Array.from({ length: Math.floor(total / step) }, (_, index) => (index + 1) * step);
  return (
    <div className={cn(TIMELINE_GRID, 'pointer-events-none absolute inset-0')} aria-hidden="true">
      <div className="col-span-3" />
      <div className="relative">
        {minor
          .filter((day) => day < total && !boundaries.has(day))
          .map((day) => (
            <span
              key={day}
              className="absolute inset-y-0 w-px bg-line/30"
              style={{ left: `${dayEnd(day, total)}%` }}
            />
          ))}
        {calendar.periods.map((period) => (
          <span
            key={period.label}
            className="absolute inset-y-0 w-px bg-line"
            style={{ left: `${dayStart(period.fromDay, total)}%` }}
          />
        ))}
        {todayDay === null ? null : (
          <span
            className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-chart-financial"
            style={{ left: `${dayStart(todayDay, total)}%` }}
          />
        )}
      </div>
      <div className="border-l border-line" />
    </div>
  );
}

/** A row's place in the Gantt's entry: its bar grows, then its figures come in (globals.css). */
function entry(row: number, style: CSSProperties): CSSProperties {
  return { ...style, '--row': row } as CSSProperties;
}

type BarProps = { activity: ProgramActivity; totalDays: number; row: number };

function Bar({ activity, totalDays, row }: BarProps) {
  const end = activityEndDay(activity);
  const late = latestFinishDay(activity);
  const left = dayStart(activity.startDay, totalDays);
  return (
    <div className="relative h-11" aria-hidden="true">
      {/* Over the S-curve, with a halo of the card's colour so the line never crosses a figure. */}
      {activity.plannedProgress.map((point) => (
        <span
          key={point.day}
          className="gantt-mark numeric absolute top-1 z-[1] -translate-x-full pr-0.5 font-mono text-[10px] leading-none text-muted [text-shadow:0_0_2px_var(--panel),0_0_2px_var(--panel),0_0_4px_var(--panel)]"
          style={entry(row, { left: `${dayEnd(point.day, totalDays)}%` })}
        >
          {Math.round(point.cumulative * 100)}%
        </span>
      ))}
      {late !== null && late > end ? (
        <>
          <span
            className="gantt-mark absolute bottom-[17px] h-0.5 bg-control-line"
            style={entry(row, {
              left: `${dayEnd(end, totalDays)}%`,
              width: spanWidth(end + 1, late, totalDays),
            })}
          />
          <span
            className="gantt-mark absolute bottom-[13px] h-2.5 w-0.5 -translate-x-full bg-control-line"
            style={entry(row, { left: `${dayEnd(late, totalDays)}%` })}
          />
        </>
      ) : null}
      <span
        className={cn(
          'gantt-bar absolute bottom-3 h-3 min-w-1 rounded-[4px]',
          isCritical(activity) ? 'bg-chart-critical' : 'bg-chart-financial',
        )}
        style={entry(row, { left: `${left}%`, width: `${dayEnd(end, totalDays) - left}%` })}
      />
    </div>
  );
}

type RowProps = {
  activity: ProgramActivity;
  calendar: ProgramCalendar;
  /** Its place down the Gantt, which staggers its entry. */
  row: number;
  active: boolean;
  onShow: (event: PointerEvent<HTMLLIElement> | FocusEvent<HTMLLIElement>) => void;
};

function GanttRow({ activity, calendar, row, active, onShow }: RowProps) {
  return (
    <li
      tabIndex={0}
      aria-label={describe(activity, calendar.startsOn)}
      onPointerEnter={onShow}
      onFocus={onShow}
      className={cn(
        TIMELINE_GRID,
        'group items-center border-b border-line/60 text-[13px] outline-none transition-colors duration-180 focus-visible:bg-raised',
        active && 'bg-raised',
      )}
    >
      <div
        className={cn(
          'sticky left-0 z-[1] flex min-w-0 items-center gap-2 self-stretch py-2 pr-2 transition-colors duration-180 group-focus-visible:bg-raised',
          active ? 'bg-raised' : 'bg-[var(--panel)]',
        )}
      >
        <span className="truncate font-medium text-ink" title={activity.name}>
          {activity.name}
        </span>
      </div>
      <div className="numeric py-2 text-right font-mono text-[12px] text-ink">
        {Math.round(activity.durationDays)}
      </div>
      <div className="numeric py-2 pr-3 text-right font-mono text-[12px] text-ink">
        {activity.cost === null ? '—' : formatMoney(activity.cost, true)}
      </div>
      <Bar activity={activity} totalDays={calendar.totalDays} row={row} />
      <div />
    </li>
  );
}

type TooltipProps = { activity: ProgramActivity; calendar: ProgramCalendar; top: number };

function GanttTooltip({ activity, calendar, top }: TooltipProps) {
  const end = activityEndDay(activity);
  const start = dayStart(activity.startDay, calendar.totalDays);
  const anchor =
    start > 55 ? { right: `${100 - dayEnd(end, calendar.totalDays)}%` } : { left: `${start}%` };
  return (
    <div
      className={cn(TIMELINE_GRID, 'pointer-events-none absolute inset-x-0 z-20')}
      style={{ top }}
    >
      <div className="col-span-3" />
      <div className="relative">
        <div
          role="tooltip"
          className="absolute mt-1 w-72 rounded-control border border-line bg-raised p-3 text-xs shadow-raised"
          style={anchor}
        >
          <p className="numeric font-mono text-[13px] font-semibold text-ink">
            {formatDayRange(activity.startDay, end, calendar.startsOn)} ·{' '}
            {formatDays(activity.durationDays)}
          </p>
          <p className="mt-0.5 text-muted">{activity.name}</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-muted">Holgura</dt>
            <dd className="text-ink">{floatText(activity, calendar.startsOn)}</dd>
            <dt className="text-muted">Costo</dt>
            <dd className="numeric font-mono text-ink">
              {activity.cost === null ? 'Sin dato' : formatMoney(activity.cost, true)}
            </dd>
            <dt className="text-muted">Programado</dt>
            <dd className="text-ink">{progressText(activity, calendar.startsOn)}</dd>
          </dl>
        </div>
      </div>
    </div>
  );
}

type Hover = { kind: 'row'; id: string; top: number } | { kind: 'point'; index: number } | null;

/**
 * The master schedule laid out like the Excel it came from: bars with their programmed
 * percentages, float to the last possible day, the S-curve over the bars with its axis, and the
 * period sums underneath. Critical activities in Racing, the rest in Glacial. As it comes in, the
 * bars grow from their start one row after another and the curve traces itself over them.
 */
export function ProgramGantt({ program, today }: { program: WorkProgram; today: string }) {
  const [hover, setHover] = useState<Hover>(null);
  const { calendar } = program;
  const steps = programmedCurve(program);
  const todayDay = todayIn(calendar, today);
  const activeRow =
    hover?.kind === 'row'
      ? program.activities.find((activity) => activity.id === hover.id)
      : undefined;
  const show = (id: string) => (event: PointerEvent<HTMLLIElement> | FocusEvent<HTMLLIElement>) =>
    setHover({
      kind: 'row',
      id,
      top: event.currentTarget.offsetTop + event.currentTarget.offsetHeight,
    });
  return (
    <div>
      <GanttHeader calendar={calendar} todayDay={todayDay} />
      <div className="relative" onPointerLeave={() => setHover(null)} onBlur={() => setHover(null)}>
        <GanttGrid calendar={calendar} todayDay={todayDay} />
        <ol aria-label="Actividades del programa" className="relative">
          {program.activities.map((activity, row) => (
            <GanttRow
              key={activity.id}
              activity={activity}
              calendar={calendar}
              row={row}
              active={hover?.kind === 'row' && hover.id === activity.id}
              onShow={show(activity.id)}
            />
          ))}
        </ol>
        <CurveLayer
          steps={steps}
          totalDays={calendar.totalDays}
          rows={program.activities.length}
          startsOn={calendar.startsOn}
          active={hover?.kind === 'point' ? hover.index : null}
          onActive={(index) => setHover(index === null ? null : { kind: 'point', index })}
        />
        {activeRow && hover?.kind === 'row' ? (
          <GanttTooltip activity={activeRow} calendar={calendar} top={hover.top} />
        ) : null}
      </div>
      <ProgramSums steps={steps} cost={programCost(program)} totalDays={calendar.totalDays} />
    </div>
  );
}
