'use client';

import { useState, type FocusEvent, type PointerEvent } from 'react';
import { cn } from '@/shared/lib/cn';
import {
  activityEndDay,
  isCritical,
  latestFinishDay,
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
import { dayEnd, dayStart, MAX_PERIOD_LABELS, TIMELINE_GRID } from './timeline';

function describe(activity: ProgramActivity, startsOn: string | null): string {
  const range = formatDayRange(activity.startDay, activityEndDay(activity), startsOn);
  const cost = activity.cost === null ? '' : `, ${formatMoney(activity.cost)}`;
  return `${activity.name}: ${range}, ${formatDays(activity.durationDays)}. ${floatText(activity, startsOn)}${cost}.`;
}

function GanttHeader({ calendar }: { calendar: ProgramCalendar }) {
  const stride = Math.max(1, Math.ceil(calendar.periods.length / MAX_PERIOD_LABELS));
  return (
    <div className={cn(TIMELINE_GRID, 'border-b border-line text-[11px] font-medium text-muted')}>
      <div className="sticky left-0 z-[2] bg-surface py-2.5">Actividad</div>
      <div className="py-2.5 text-right">Días</div>
      <div className="py-2.5 pr-3 text-right">Importe</div>
      <div className="relative" aria-hidden="true">
        {calendar.periods.map((period, index) => (
          <span
            key={period.label}
            className="numeric absolute inset-y-0 flex flex-col justify-center gap-0.5 whitespace-nowrap border-l border-line/70 pl-1.5 font-mono"
            style={{
              left: `${dayStart(period.fromDay, calendar.totalDays)}%`,
              width: `${dayEnd(period.toDay, calendar.totalDays) - dayStart(period.fromDay, calendar.totalDays)}%`,
            }}
          >
            <span>{index % stride === 0 ? period.label : ''}</span>
            {calendar.startsOn && index % stride === 0 ? (
              <span className="text-[10px] font-normal">
                {formatDayRange(period.fromDay, period.fromDay, calendar.startsOn)}
              </span>
            ) : null}
          </span>
        ))}
      </div>
    </div>
  );
}

function PeriodLines({
  calendar,
  todayDay,
}: {
  calendar: ProgramCalendar;
  todayDay: number | null;
}) {
  const showToday = todayDay !== null && todayDay >= 1 && todayDay <= calendar.totalDays;
  return (
    <div className={cn(TIMELINE_GRID, 'pointer-events-none absolute inset-0')} aria-hidden="true">
      <div className="col-span-3" />
      <div className="relative">
        {calendar.periods.slice(1).map((period) => (
          <span
            key={period.label}
            className="absolute inset-y-0 w-px bg-line/70"
            style={{ left: `${dayStart(period.fromDay, calendar.totalDays)}%` }}
          />
        ))}
        {showToday ? (
          <span
            className="absolute inset-y-0 w-px bg-ink/70"
            style={{ left: `${dayStart(todayDay, calendar.totalDays)}%` }}
          >
            <span className="absolute -top-0.5 left-1 rounded bg-surface px-1 text-[10px] font-medium text-ink">
              Hoy
            </span>
          </span>
        ) : null}
      </div>
    </div>
  );
}

function Bar({ activity, totalDays }: { activity: ProgramActivity; totalDays: number }) {
  const end = activityEndDay(activity);
  const late = latestFinishDay(activity);
  const left = dayStart(activity.startDay, totalDays);
  return (
    <div className="relative h-9" aria-hidden="true">
      {late !== null && late > end ? (
        <>
          <span
            className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-control-line"
            style={{
              left: `${dayEnd(end, totalDays)}%`,
              width: `${dayEnd(late, totalDays) - dayEnd(end, totalDays)}%`,
            }}
          />
          <span
            className="absolute top-1/2 h-2.5 w-0.5 -translate-x-full -translate-y-1/2 bg-control-line"
            style={{ left: `${dayEnd(late, totalDays)}%` }}
          />
        </>
      ) : null}
      <span
        className={cn(
          'absolute top-1/2 h-3 min-w-1 -translate-y-1/2 rounded-[4px]',
          isCritical(activity) ? 'bg-chart-financial' : 'bg-chart-financial/45',
        )}
        style={{ left: `${left}%`, width: `${dayEnd(end, totalDays) - left}%` }}
      />
    </div>
  );
}

type RowProps = {
  activity: ProgramActivity;
  calendar: ProgramCalendar;
  active: boolean;
  onShow: (event: PointerEvent<HTMLLIElement> | FocusEvent<HTMLLIElement>) => void;
};

function GanttRow({ activity, calendar, active, onShow }: RowProps) {
  return (
    <li
      tabIndex={0}
      aria-label={describe(activity, calendar.startsOn)}
      onPointerEnter={onShow}
      onFocus={onShow}
      className={cn(
        TIMELINE_GRID,
        'group items-center border-b border-line/60 text-[13px] outline-none transition-colors duration-180 last:border-0 focus-visible:bg-raised',
        active && 'bg-raised',
      )}
    >
      <div
        className={cn(
          'sticky left-0 z-[1] flex min-w-0 items-center gap-2 py-2 pr-2 transition-colors duration-180 group-focus-visible:bg-raised',
          active ? 'bg-raised' : 'bg-surface',
        )}
      >
        <span className="truncate text-ink" title={activity.name}>
          {activity.name}
        </span>
        {isCritical(activity) ? (
          <span className="shrink-0 rounded-full bg-chart-financial/15 px-1.5 py-px text-[10px] font-medium text-ink">
            Crítica
          </span>
        ) : null}
      </div>
      <div className="numeric py-2 text-right font-mono text-[12px] text-muted">
        {Math.round(activity.durationDays)}
      </div>
      <div className="numeric py-2 pr-3 text-right font-mono text-[12px] text-muted">
        {activity.cost === null ? '—' : formatMoney(activity.cost)}
      </div>
      <Bar activity={activity} totalDays={calendar.totalDays} />
    </li>
  );
}

function GanttTooltip({
  activity,
  calendar,
  top,
}: {
  activity: ProgramActivity;
  calendar: ProgramCalendar;
  top: number;
}) {
  const end = activityEndDay(activity);
  const start = dayStart(activity.startDay, calendar.totalDays);
  const anchor =
    start > 55 ? { right: `${100 - dayEnd(end, calendar.totalDays)}%` } : { left: `${start}%` };
  return (
    <div
      className={cn(TIMELINE_GRID, 'pointer-events-none absolute inset-x-0 z-10')}
      style={{ top }}
    >
      <div className="col-span-3" />
      <div className="relative">
        <div
          role="tooltip"
          className="absolute mt-1 w-72 rounded-control border border-line bg-surface p-3 text-xs shadow-raised"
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
            <dt className="text-muted">Importe</dt>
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

/** The master schedule as a Gantt: bars, float and the critical path, read-only. */
export function ProgramGantt({ program, today }: { program: WorkProgram; today: string }) {
  const [hover, setHover] = useState<{ id: string; top: number } | null>(null);
  const { calendar } = program;
  const active = program.activities.find((activity) => activity.id === hover?.id);
  const show = (id: string) => (event: PointerEvent<HTMLLIElement> | FocusEvent<HTMLLIElement>) =>
    setHover({ id, top: event.currentTarget.offsetTop + event.currentTarget.offsetHeight });
  return (
    <div>
      <GanttHeader calendar={calendar} />
      <div className="relative" onPointerLeave={() => setHover(null)} onBlur={() => setHover(null)}>
        <PeriodLines
          calendar={calendar}
          todayDay={calendar.startsOn ? dayOf(calendar.startsOn, today) : null}
        />
        <ol aria-label="Actividades del programa" className="relative">
          {program.activities.map((activity) => (
            <GanttRow
              key={activity.id}
              activity={activity}
              calendar={calendar}
              active={activity.id === hover?.id}
              onShow={show(activity.id)}
            />
          ))}
        </ol>
        {active && hover ? (
          <GanttTooltip activity={active} calendar={calendar} top={hover.top} />
        ) : null}
      </div>
    </div>
  );
}
