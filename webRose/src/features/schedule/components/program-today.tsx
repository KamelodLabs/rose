import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { formatPercent } from '@/shared/lib/format';
import {
  activityEndDay,
  isCritical,
  type ProgramActivity,
  type WorkProgram,
} from '../model/program';
import { dayOf, formatDayRange, formatDays, formatMoney } from '../model/program-format';
import { LOOK_AHEAD_DAYS, readToday, type TodayItem, type TodayReading } from '../model/today';

const rise = (index: number) => ({ '--rise': index }) as CSSProperties;

/** Its float in the residente's words: none (critical), how much, or nothing when unknown. */
function slackOf(activity: ProgramActivity): string | null {
  if (activity.floatDays === null) return null;
  return isCritical(activity) ? 'sin holgura' : `holgura de ${formatDays(activity.floatDays)}`;
}

/** The activity's name, after a Racing dot when it is on the critical path. */
function Name({ activity, children }: { activity: ProgramActivity; children?: ReactNode }) {
  return (
    <p className="flex min-w-0 items-center gap-2 text-[13px]">
      <span
        aria-hidden="true"
        className={cn(
          'h-2 w-2 shrink-0 rounded-full',
          isCritical(activity) ? 'bg-chart-critical' : 'border border-control-line',
        )}
      />
      <span className="min-w-0 flex-1 truncate font-medium text-ink" title={activity.name}>
        {activity.name}
        {isCritical(activity) ? <span className="sr-only"> (ruta crítica)</span> : null}
      </span>
      {children}
    </p>
  );
}

/** Under way: how much it should have done by tonight, as a bar, and what is left of it. */
function UnderWay({ item, startsOn, row }: { item: TodayItem; startsOn: string; row: number }) {
  const { activity } = item;
  const end = activityEndDay(activity);
  const details = [`hasta el ${formatDayRange(end, end, startsOn)}`, slackOf(activity)];
  return (
    <li className="rise py-2.5" style={rise(row)}>
      <Name activity={activity}>
        <span className="numeric shrink-0 text-[12px] text-ink">
          {item.days === 1 ? 'termina hoy' : `quedan ${item.days} días`}
        </span>
      </Name>
      <div className="mt-2 flex items-center gap-3 pl-4">
        <span className="h-1.5 flex-1 rounded-full bg-line/50" aria-hidden="true">
          <span
            className={cn(
              'gantt-bar block h-full rounded-full',
              isCritical(activity) ? 'bg-chart-critical' : 'bg-chart-financial',
            )}
            style={{ width: `${Math.round(item.share * 100)}%`, '--row': row } as CSSProperties}
          />
        </span>
        <span className="numeric w-24 shrink-0 text-right font-mono text-[11px] text-ink">
          {Math.round(item.share * 100)}% hoy
        </span>
      </div>
      <p className="mt-1 pl-4 text-[11px] text-muted">{details.filter(Boolean).join(' · ')}</p>
    </li>
  );
}

/** Starting soon: in how many days, and what it brings: its dates, length and float. */
function StartingSoon({ item, startsOn, row }: { item: TodayItem; startsOn: string; row: number }) {
  const { activity } = item;
  const details = [
    formatDayRange(activity.startDay, activityEndDay(activity), startsOn),
    formatDays(activity.durationDays),
    slackOf(activity),
  ];
  return (
    <li className="rise py-2.5" style={rise(row)}>
      <Name activity={activity}>
        <span className="numeric shrink-0 text-[12px] text-ink">
          {item.days === 1 ? 'mañana' : `en ${item.days} días`}
        </span>
      </Name>
      <p className="mt-1 pl-4 text-[11px] text-muted">{details.filter(Boolean).join(' · ')}</p>
    </li>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h4 className="flex items-baseline gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
        {title} <span className="numeric font-mono font-normal">{count}</span>
      </h4>
      {children}
    </div>
  );
}

/** Later or finished: one line each, folded, so the two groups that matter today lead. */
function Folded({
  title,
  items,
  line,
}: {
  title: string;
  items: TodayItem[];
  line: (item: TodayItem) => string;
}) {
  if (items.length === 0) return null;
  return (
    <details>
      <summary className="cursor-pointer text-xs font-medium text-muted hover:text-ink">
        {title} ({items.length})
      </summary>
      <ul className="mt-1 divide-y divide-line/60">
        {items.map((item) => (
          <li key={item.activity.id} className="py-2">
            <Name activity={item.activity}>
              <span className="numeric shrink-0 text-[11px] text-muted">{line(item)}</span>
            </Name>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Where today stands in the program, and what it should have done by tonight. */
function whenOf({ day, endDay }: TodayReading, startsOn: string): string {
  const date = (at: number) => formatDayRange(at, at, startsOn);
  if (day === 0) return `Arranca mañana, ${date(1)}`;
  if (day < 1) return `Arranca el ${date(1)}, en ${formatDays(1 - day)}`;
  if (day > endDay) return `El programa terminó el ${date(endDay)}`;
  return `Hoy, ${date(day)} · día ${day} de ${endDay}`;
}

function Summary({ reading, startsOn }: { reading: TodayReading; startsOn: string }) {
  const { programmed } = reading;
  const when = whenOf(reading, startsOn);
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h3 id="hoy-title" className="text-base font-semibold text-ink">
          Qué toca hoy
        </h3>
        <p className="numeric mt-1 text-xs text-muted">{when}</p>
      </div>
      <p className="text-right">
        <span className="block text-[11px] text-muted">Programado a hoy</span>
        <span className="odometer numeric block font-display text-2xl font-semibold leading-tight text-ink">
          {formatPercent(programmed.cumulative)}
        </span>
        {programmed.amount === null ? null : (
          <span className="numeric block font-mono text-[11px] text-muted">
            {formatMoney(programmed.amount)}
          </span>
        )}
      </p>
    </div>
  );
}

function TodayGroups({ reading, startsOn }: { reading: TodayReading; startsOn: string }) {
  const { groups } = reading;
  const underWay = groups['en-curso'];
  const soon = groups.pronto;
  return (
    <div className="mt-4 grid gap-6 xl:grid-cols-2">
      <Group title="En curso" count={underWay.length}>
        {underWay.length > 0 ? (
          <ul className="divide-y divide-line/60">
            {underWay.map((item, row) => (
              <UnderWay key={item.activity.id} item={item} startsOn={startsOn} row={row} />
            ))}
          </ul>
        ) : (
          <p className="py-2.5 text-xs text-muted">Nada en curso hoy.</p>
        )}
      </Group>
      <Group title={`Próximos ${LOOK_AHEAD_DAYS} días`} count={soon.length}>
        {soon.length > 0 ? (
          <ul className="divide-y divide-line/60">
            {soon.map((item, row) => (
              <StartingSoon key={item.activity.id} item={item} startsOn={startsOn} row={row} />
            ))}
          </ul>
        ) : (
          <p className="py-2.5 text-xs text-muted">Nada arranca en las próximas dos semanas.</p>
        )}
      </Group>
    </div>
  );
}

/**
 * The program read against today, for the residente: what should be under way and how far along
 * it should be by tonight, what starts within two weeks to line up crews and material, then what
 * comes later and what the program has finished, folded. Racing marks only the critical path.
 * Without a start date there is no today: it says what the date brings.
 */
export function ProgramToday({ program, today }: { program: WorkProgram; today: string }) {
  const { startsOn } = program.calendar;
  return (
    <section aria-labelledby="hoy-title" className="border-t border-line px-4 py-4">
      {startsOn ? (
        <TodayReadingView
          reading={readToday(program, dayOf(startsOn, today))}
          startsOn={startsOn}
        />
      ) : (
        <>
          <h3 id="hoy-title" className="text-base font-semibold text-ink">
            Qué toca hoy
          </h3>
          <p className="mt-1 text-xs text-muted">
            Con la fecha de inicio, aquí se ve qué está en curso cada día y qué arranca en las
            próximas dos semanas.
          </p>
        </>
      )}
    </section>
  );
}

function TodayReadingView({ reading, startsOn }: { reading: TodayReading; startsOn: string }) {
  const { groups } = reading;
  return (
    <>
      <Summary reading={reading} startsOn={startsOn} />
      <TodayGroups reading={reading} startsOn={startsOn} />
      <div className="mt-4 space-y-2 border-t border-line/60 pt-3">
        <Folded
          title="Más adelante"
          items={groups.despues}
          line={(item) =>
            `en ${item.days} días · ${formatDayRange(item.activity.startDay, item.activity.startDay, startsOn)}`
          }
        />
        <Folded
          title="Terminadas según el programa"
          items={groups.terminada}
          line={(item) => {
            const end = activityEndDay(item.activity);
            return `terminó el ${formatDayRange(end, end, startsOn)}`;
          }}
        />
      </div>
    </>
  );
}
