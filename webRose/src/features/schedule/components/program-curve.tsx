'use client';

import type { CSSProperties } from 'react';
import { cn } from '@/shared/lib/cn';
import { formatPercent } from '@/shared/lib/format';
import type { CurveStep } from '../model/program';
import { formatDayRange, formatMoney } from '../model/program-format';
import { axisTicks, dayEnd, TIMELINE_GRID } from './timeline';

type Point = { x: number; y: number };

function CurveTooltip({
  step,
  point,
  startsOn,
}: {
  step: CurveStep;
  point: Point;
  startsOn: string | null;
}) {
  const anchor = point.x > 70 ? { right: `${100 - point.x}%` } : { left: `${point.x}%` };
  const below = point.y > 70;
  return (
    <div
      role="tooltip"
      className={cn(
        'pointer-events-none absolute z-20 w-60 rounded-control border border-line bg-raised p-3 text-xs shadow-raised',
        below ? 'mt-4' : '-mt-4 -translate-y-full',
      )}
      style={{ ...anchor, top: `${100 - point.y}%` }}
    >
      <p className="numeric font-mono text-[13px] font-semibold text-ink">
        {formatPercent(step.cumulative)} acumulado
      </p>
      <p className="mt-0.5 text-muted">
        al {formatDayRange(step.period.toDay, step.period.toDay, startsOn)}, cierre del periodo{' '}
        {step.period.label}
      </p>
      {step.amount !== null ? (
        <p className="numeric mt-1 font-mono text-ink">
          {formatMoney(step.amount, true)}{' '}
          <span className="font-sans text-muted">en el periodo</span>
        </p>
      ) : null}
    </div>
  );
}

type CurveLayerProps = {
  steps: CurveStep[];
  totalDays: number;
  rows: number;
  startsOn: string | null;
  active: number | null;
  onActive: (index: number | null) => void;
};

/**
 * The programmed S-curve drawn over the Gantt, as the Excel does: 0 % at the foot of the last
 * activity, 100 % at the top of the first, a point at each period's close, and its axis on the
 * right. Only the points take the pointer, so the bars under the line stay reachable. It traces
 * itself once the bars have grown, each point popping in as the line reaches it (globals.css).
 */
export function CurveLayer({
  steps,
  totalDays,
  rows,
  startsOn,
  active,
  onActive,
}: CurveLayerProps) {
  const points: Point[] = [
    { x: 0, y: 0 },
    ...steps.map((step) => ({ x: dayEnd(step.period.toDay, totalDays), y: step.cumulative })),
  ];
  const line = points.map((point) => `${point.x},${100 - point.y}`).join(' ');
  const activeStep = active === null ? undefined : steps[active];
  const activePoint = active === null ? undefined : points[active + 1];
  return (
    <div
      className={cn(TIMELINE_GRID, 'pointer-events-none absolute inset-0')}
      style={{ '--rows': rows } as CSSProperties}
    >
      <div className="col-span-3" />
      <div className="relative">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="gantt-curve absolute inset-0 h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <polyline
            points={line}
            fill="none"
            stroke="var(--ink)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {points.map((point, index) => (
          <span
            key={`${point.x}-${point.y}`}
            className={cn(
              'absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center',
              index > 0 && 'pointer-events-auto',
            )}
            style={{ left: `${point.x}%`, top: `${100 - point.y}%` }}
            onPointerEnter={index > 0 ? () => onActive(index - 1) : undefined}
            onPointerLeave={index > 0 ? () => onActive(null) : undefined}
            aria-hidden="true"
          >
            <span
              className={cn(
                'gantt-point rounded-full bg-ink ring-2 ring-[var(--panel)] transition-[width,height] duration-180',
                index - 1 === active ? 'h-3 w-3' : 'h-2 w-2',
              )}
              style={{ '--at': point.x / 100 } as CSSProperties}
            />
          </span>
        ))}
        {activeStep && activePoint ? (
          <CurveTooltip step={activeStep} point={activePoint} startsOn={startsOn} />
        ) : null}
      </div>
      <div className="relative" aria-hidden="true">
        {axisTicks(rows).map((tick) => (
          <span
            key={tick}
            className="numeric absolute left-0 flex -translate-y-1/2 items-center gap-1 font-mono text-[10px] leading-none text-muted"
            style={{ top: `${100 - tick}%` }}
          >
            <span className="h-px w-1.5 bg-line" />
            {tick}
          </span>
        ))}
      </div>
    </div>
  );
}
