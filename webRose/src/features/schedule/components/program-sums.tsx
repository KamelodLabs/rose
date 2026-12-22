import { cn } from '@/shared/lib/cn';
import type { CurveStep } from '../model/program';
import { formatMoney } from '../model/program-format';
import { dayEnd, dayStart, TIMELINE_GRID } from './timeline';

type SumRowProps = {
  label: string;
  total?: string;
  steps: CurveStep[];
  totalDays: number;
  values: string[];
};

function SumRow({ label, total, steps, totalDays, values }: SumRowProps) {
  return (
    <div className={cn(TIMELINE_GRID, 'items-center border-b border-line/60 last:border-0')}>
      <div className="sticky left-0 z-[1] flex items-center self-stretch bg-[var(--panel)] py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
        {label}
      </div>
      <div />
      <div className="numeric py-2 pr-3 text-right font-mono text-[12px] font-semibold text-ink">
        {total}
      </div>
      <div className="relative h-8">
        {steps.map((step, index) => (
          <span
            key={step.period.label}
            className="numeric absolute inset-y-0 flex items-center justify-center whitespace-nowrap border-l border-line font-mono text-[11px] text-ink"
            style={{
              left: `${dayStart(step.period.fromDay, totalDays)}%`,
              width: `${dayEnd(step.period.toDay, totalDays) - dayStart(step.period.fromDay, totalDays)}%`,
            }}
          >
            {values[index]}
          </span>
        ))}
      </div>
      <div />
    </div>
  );
}

type ProgramSumsProps = { steps: CurveStep[]; cost: number | null; totalDays: number };

/** The Excel's closing rows: amount, share and cumulative share programmed in each period. */
export function ProgramSums({ steps, cost, totalDays }: ProgramSumsProps) {
  const shares = steps.map((step, index) => step.cumulative - (steps[index - 1]?.cumulative ?? 0));
  const rows = { steps, totalDays };
  return (
    <div className="border-t-2 border-line">
      <SumRow
        {...rows}
        label="Sumas"
        total={cost === null ? '—' : formatMoney(cost, true)}
        values={steps.map((step) => (step.amount === null ? '—' : formatMoney(step.amount)))}
      />
      <SumRow {...rows} label="Porcentaje" values={shares.map((share) => `${share.toFixed(2)}%`)} />
      <SumRow
        {...rows}
        label="Porcentaje acumulado"
        values={steps.map((step) => `${step.cumulative.toFixed(2)}%`)}
      />
    </div>
  );
}
