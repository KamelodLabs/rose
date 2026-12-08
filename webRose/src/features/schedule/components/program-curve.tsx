'use client';

import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { cn } from '@/shared/lib/cn';
import { formatPercent } from '@/shared/lib/format';
import { programmedCurve, type CurveStep, type WorkProgram } from '../model/program';
import { formatDayRange, formatMoney } from '../model/program-format';
import { dayEnd, TIMELINE_GRID } from './timeline';

const TICKS = [100, 50, 0];

type Point = { x: number; y: number };

/** Points of the curve in percent of the plot, from the origin to each period's end. */
function curvePoints(steps: CurveStep[], totalDays: number): Point[] {
  return [
    { x: 0, y: 0 },
    ...steps.map((step) => ({ x: dayEnd(step.period.toDay, totalDays), y: step.cumulative })),
  ];
}

function nearestStep(points: Point[], x: number): number {
  let best = 0;
  points.slice(1).forEach((point, index) => {
    const current = points[best + 1];
    if (current && Math.abs(point.x - x) < Math.abs(current.x - x)) best = index;
  });
  return best;
}

/** Arrow keys walk the periods; any other key leaves the selection alone. */
function stepFromKey(key: string, active: number | null, count: number): number | null {
  const move = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
  if (move === 0) return null;
  const from = active ?? (move > 0 ? -1 : count);
  return Math.min(count - 1, Math.max(0, from + move));
}

function CurveFocus({
  step,
  point,
  startsOn,
}: {
  step: CurveStep;
  point: Point;
  startsOn: string | null;
}) {
  const anchor = point.x > 70 ? { right: `${100 - point.x}%` } : { left: `${point.x}%` };
  return (
    <>
      <span
        className="absolute inset-y-0 w-px bg-ink/50"
        style={{ left: `${point.x}%` }}
        aria-hidden="true"
      />
      <div
        role="tooltip"
        className="pointer-events-none absolute -top-3 z-10 w-56 -translate-y-full rounded-control border border-line bg-surface p-3 text-xs shadow-raised"
        style={anchor}
      >
        <p className="numeric font-mono text-[13px] font-semibold text-ink">
          {formatPercent(step.cumulative)}
        </p>
        <p className="mt-0.5 text-muted">
          acumulado al {formatDayRange(step.period.toDay, step.period.toDay, startsOn)}
        </p>
        {step.amount !== null ? (
          <p className="numeric mt-1 font-mono text-ink">
            {formatMoney(step.amount)}{' '}
            <span className="font-sans text-muted">en el periodo {step.period.label}</span>
          </p>
        ) : null}
      </div>
    </>
  );
}

function CurveMarks({ points, active }: { points: Point[]; active: number | null }) {
  const line = points.map((point) => `${point.x},${100 - point.y}`).join(' ');
  const last = points[points.length - 1] ?? { x: 0, y: 0 };
  return (
    <div aria-hidden="true">
      {TICKS.map((tick) => (
        <span
          key={tick}
          className="absolute inset-x-0 h-px bg-line/70"
          style={{ top: `${100 - tick}%` }}
        />
      ))}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
      >
        <polygon
          points={`0,100 ${line} ${last.x},100`}
          fill="var(--chart-financial)"
          opacity="0.1"
        />
        <polyline
          points={line}
          fill="none"
          stroke="var(--chart-financial)"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {points.slice(1).map((point, index) => (
        <span
          key={point.x}
          className={cn(
            'absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-chart-financial ring-2 ring-surface',
            index === active ? 'h-3 w-3' : 'h-2 w-2',
          )}
          style={{ left: `${point.x}%`, top: `${100 - point.y}%` }}
        />
      ))}
      <span
        className="numeric absolute -translate-x-full -translate-y-full pb-1.5 pr-2 font-mono text-[11px] text-ink"
        style={{ left: `${last.x}%`, top: `${100 - last.y}%` }}
      >
        {formatPercent(last.y)}
      </span>
    </div>
  );
}

/** The programmed S-curve on the Gantt's time axis: cumulative progress at each period's end. */
export function ProgramCurve({ program }: { program: WorkProgram }) {
  const [active, setActive] = useState<number | null>(null);
  const steps = programmedCurve(program);
  const points = curvePoints(steps, program.calendar.totalDays);
  const activeStep = active === null ? undefined : steps[active];
  const activePoint = active === null ? undefined : points[active + 1];

  function onMove(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    setActive(nearestStep(points, ((event.clientX - box.left) / box.width) * 100));
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const next = stepFromKey(event.key, active, steps.length);
    if (next === null) return;
    event.preventDefault();
    setActive(next);
  }

  return (
    <figure className="border-t border-line" aria-labelledby="curva-programada-title">
      <figcaption className="pt-4">
        <h3 id="curva-programada-title" className="text-sm font-semibold text-ink">
          Curva S programada
        </h3>
        <p className="mt-0.5 text-xs text-muted">
          Avance acumulado al cierre de cada periodo, ponderado por{' '}
          {steps.every((step) => step.amount !== null) ? 'importe' : 'duración'}.
        </p>
      </figcaption>
      <div className={cn(TIMELINE_GRID, 'pb-6 pt-8')}>
        <div className="relative col-span-3 h-36" aria-hidden="true">
          {TICKS.map((tick) => (
            <span
              key={tick}
              className="numeric absolute right-3 -translate-y-1/2 font-mono text-[10px] text-muted"
              style={{ top: `${100 - tick}%` }}
            >
              {tick}%
            </span>
          ))}
        </div>
        <div
          className="relative h-36 outline-none focus-visible:ring-2 focus-visible:ring-focus"
          tabIndex={0}
          aria-label={`Curva S programada en ${steps.length} periodos. Usa las flechas para recorrerla.`}
          onPointerMove={onMove}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
        >
          <CurveMarks points={points} active={active} />
          <p className="sr-only" aria-live="polite">
            {activeStep
              ? `Periodo ${activeStep.period.label}: ${formatPercent(activeStep.cumulative)} acumulado`
              : ''}
          </p>
          {activeStep && activePoint ? (
            <CurveFocus
              step={activeStep}
              point={activePoint}
              startsOn={program.calendar.startsOn}
            />
          ) : null}
        </div>
      </div>
    </figure>
  );
}
