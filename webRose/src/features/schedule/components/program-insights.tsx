import type { CSSProperties } from 'react';
import { formatPercent } from '@/shared/lib/format';
import { Card } from '@/shared/ui/card';
import {
  activityEndDay,
  isCritical,
  programCost,
  type ProgramActivity,
  type WorkProgram,
} from '../model/program';
import { dayOf, formatDayRange, formatDays, formatMoney } from '../model/program-format';

/** Critical activities listed before the rest are counted. */
const SHOWN_CRITICAL = 8;
/** Partidas drawn one by one before the rest are added up. */
const SHOWN_COSTS = 8;

type ProgramInsightsProps = {
  program: WorkProgram;
  /** Today's date (ISO), to mark the critical activity under way once the program has a date. */
  today: string;
};

/** Where today falls against the critical path: the activity under way or the next to start. */
function currentOf(critical: ProgramActivity[], todayDay: number | null) {
  if (todayDay === null) return null;
  const activity = critical.find((candidate) => activityEndDay(candidate) >= todayDay);
  if (!activity) return null;
  return { id: activity.id, label: activity.startDay <= todayDay ? 'En curso' : 'Sigue' };
}

/**
 * The program's critical path: its activities without float, in order, with their days (or
 * dates, once it has a start date), and the one under way or next marked. Racing marks only them.
 */
function CriticalPathCard({ program, today, wide }: ProgramInsightsProps & { wide: boolean }) {
  const critical = program.activities.filter(isCritical);
  const { startsOn } = program.calendar;
  const now = currentOf(critical, startsOn ? dayOf(startsOn, today) : null);
  const more = critical.length - SHOWN_CRITICAL;
  return (
    <Card
      className={wide ? 'p-5 xl:col-span-12' : 'p-5 xl:col-span-5'}
      aria-labelledby="ruta-critica-title"
    >
      <h2 id="ruta-critica-title" className="text-base font-semibold text-ink">
        Ruta crítica
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        {critical.length > 0
          ? `${critical.length} de ${program.activities.length} actividades sin holgura: si una se atrasa, se atrasa el programa.`
          : 'La hoja no pinta holguras, así que no se sabe qué actividades son críticas.'}
      </p>
      <ol className="mt-3 divide-y divide-line/70">
        {critical.slice(0, SHOWN_CRITICAL).map((activity) => (
          <li key={activity.id} className="flex items-center gap-3 py-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-chart-critical" aria-hidden="true" />
            <span
              className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink"
              title={activity.name}
            >
              {activity.name}
            </span>
            {now?.id === activity.id ? (
              <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[11px] font-medium text-ink">
                {now.label}
              </span>
            ) : null}
            <span className="numeric shrink-0 text-right text-[12px] text-muted">
              {formatDayRange(activity.startDay, activityEndDay(activity), startsOn)} ·{' '}
              {formatDays(activity.durationDays)}
            </span>
          </li>
        ))}
      </ol>
      {more > 0 ? <p className="mt-2 text-xs text-muted">y {more} más en el Gantt</p> : null}
    </Card>
  );
}

/**
 * Where the program's money goes: its partidas by cost, largest first, each with its share of
 * the total, the smaller ones added up at the foot. Only for programs whose every activity has a
 * cost. Data in Glacial; the bars grow in as the card comes (globals.css, `.cost-bar`).
 */
function CostCard({ program }: { program: WorkProgram }) {
  const total = programCost(program) ?? 0;
  const sorted = [...program.activities].sort((a, b) => (b.cost ?? 0) - (a.cost ?? 0));
  const largest = sorted[0]?.cost ?? total;
  const rest = sorted.slice(SHOWN_COSTS);
  const restCost = rest.reduce((sum, activity) => sum + (activity.cost ?? 0), 0);
  return (
    <Card className="p-5 xl:col-span-7" aria-labelledby="costo-partida-title">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="costo-partida-title" className="text-base font-semibold text-ink">
            Costo por partida
          </h2>
          <p className="mt-1 text-xs text-muted">Lo programado en el archivo, de mayor a menor.</p>
        </div>
        <p className="numeric shrink-0 text-right font-display text-lg font-semibold text-ink">
          {formatMoney(total)}
          <span className="block font-sans text-[11px] font-normal text-muted">en total</span>
        </p>
      </div>
      <ul className="mt-4 space-y-3.5">
        {sorted.slice(0, SHOWN_COSTS).map((activity, row) => {
          const cost = activity.cost ?? 0;
          return (
            <li
              key={activity.id}
              className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_6.5rem_3.5rem] items-center gap-3"
            >
              <span className="truncate text-[13px] font-medium text-ink" title={activity.name}>
                {activity.name}
              </span>
              <span className="h-2 rounded-full bg-line/50" aria-hidden="true">
                <span
                  className="cost-bar block h-full rounded-full bg-chart-financial"
                  style={{ width: `${(100 * cost) / largest}%`, '--row': row } as CSSProperties}
                />
              </span>
              <span className="numeric text-right font-mono text-[12px] text-ink">
                {formatMoney(cost)}
              </span>
              <span className="numeric text-right font-mono text-[12px] text-muted">
                {formatPercent((100 * cost) / total)}
              </span>
            </li>
          );
        })}
      </ul>
      {rest.length > 0 ? (
        <p className="numeric mt-3 text-xs text-muted">
          Otras {rest.length} partidas: {formatMoney(restCost)} (
          {formatPercent((100 * restCost) / total)})
        </p>
      ) : null}
    </Card>
  );
}

/**
 * What the program in view tells beyond its Gantt, read from the program itself: its critical path
 * and where its cost goes. The obra's other figures (unit prices, insumos) come with the budget.
 */
export function ProgramInsights({ program, today }: ProgramInsightsProps) {
  const costed = (programCost(program) ?? 0) > 0;
  return (
    <div className="grid gap-6 xl:grid-cols-12">
      <CriticalPathCard program={program} today={today} wide={!costed} />
      {costed ? <CostCard program={program} /> : null}
    </div>
  );
}
