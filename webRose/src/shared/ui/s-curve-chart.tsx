import { cn } from '@/shared/lib/cn';

export type CurvePoint = {
  label: string;
  physical: number;
  financial: number;
};

const WIDTH = 760;
const HEIGHT = 260;
const PAD = { top: 18, right: 18, bottom: 30, left: 38 };
const TICKS = [0, 25, 50, 75, 100];

type ChartPoint = { x: number; y: number };

function project(points: CurvePoint[], key: 'physical' | 'financial'): ChartPoint[] {
  const innerWidth = WIDTH - PAD.left - PAD.right;
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;
  const step = points.length > 1 ? innerWidth / (points.length - 1) : innerWidth;

  return points.map((point, index) => ({
    x: PAD.left + step * index,
    y: PAD.top + innerHeight * (1 - point[key] / 100),
  }));
}

function linePath(points: ChartPoint[]): string {
  return points.reduce((path, point, index) => {
    const previous = points[index - 1];
    if (!previous) return `M ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
    const controlX = ((previous.x + point.x) / 2).toFixed(2);
    return `${path} C ${controlX} ${previous.y.toFixed(2)}, ${controlX} ${point.y.toFixed(2)}, ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  }, '');
}

function areaPath(points: ChartPoint[]): string {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return '';
  const baseline = HEIGHT - PAD.bottom;
  return `${linePath(points)} L ${last.x.toFixed(2)} ${baseline} L ${first.x.toFixed(2)} ${baseline} Z`;
}

function tickY(value: number): number {
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;
  return PAD.top + innerHeight * (1 - value / 100);
}

type SCurveChartProps = {
  points: CurvePoint[];
  className?: string;
};

export function SCurveChart({ points, className }: SCurveChartProps) {
  const physical = project(points, 'physical');
  const financial = project(points, 'financial');
  const latest = points[points.length - 1] ?? { label: '', physical: 0, financial: 0 };
  const lastPhysical = physical[physical.length - 1];
  const lastFinancial = financial[financial.length - 1];
  const labelStep = Math.max(1, Math.ceil(points.length / 6));

  return (
    <figure className={cn('min-w-0', className)}>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
        <span className="inline-flex items-center gap-2">
          <span className="h-0.5 w-5 rounded-full bg-chart-physical" aria-hidden="true" />
          Avance físico
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="h-0.5 w-5 border-t-2 border-dashed border-chart-financial"
            aria-hidden="true"
          />
          Avance financiero
        </span>
        <span className="numeric ml-auto font-mono text-[11px] text-muted">Corte S15</span>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full"
        role="img"
        aria-label={`Curva S de avance. Avance físico ${latest.physical}%, avance financiero ${latest.financial}%.`}
      >
        <title>{`Curva S: avance físico ${latest.physical}% y financiero ${latest.financial}%`}</title>
        {TICKS.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={tickY(tick)}
              y2={tickY(tick)}
              stroke="var(--line)"
              strokeDasharray={tick === 0 ? undefined : '3 6'}
            />
            <text
              x={PAD.left - 10}
              y={tickY(tick) + 4}
              textAnchor="end"
              fontSize="10"
              fill="var(--muted)"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {tick}%
            </text>
          </g>
        ))}

        <path d={areaPath(physical)} fill="var(--chart-physical)" opacity="0.08" />
        <path
          d={linePath(financial)}
          fill="none"
          stroke="var(--chart-financial)"
          strokeWidth="2.4"
          strokeDasharray="5 5"
          strokeLinecap="round"
        />
        <path
          d={linePath(physical)}
          fill="none"
          stroke="var(--chart-physical)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {points.map((point, index) => {
          const pointAt = physical[index];
          if (!pointAt || (index % labelStep !== 0 && index !== points.length - 1)) return null;
          return (
            <text
              key={point.label}
              x={pointAt.x}
              y={HEIGHT - 8}
              textAnchor="middle"
              fontSize="10"
              fill="var(--muted)"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {point.label}
            </text>
          );
        })}

        {lastPhysical ? (
          <circle
            cx={lastPhysical.x}
            cy={lastPhysical.y}
            r="4"
            fill="var(--chart-physical)"
            stroke="var(--surface)"
            strokeWidth="2"
          />
        ) : null}
        {lastFinancial ? (
          <circle
            cx={lastFinancial.x}
            cy={lastFinancial.y}
            r="3.5"
            fill="var(--chart-financial)"
            stroke="var(--surface)"
            strokeWidth="2"
          />
        ) : null}
      </svg>
    </figure>
  );
}
