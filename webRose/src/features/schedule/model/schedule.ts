import type { BadgeTone } from '@/shared/ui/badge';
import type { CurvePoint } from '@/shared/ui/s-curve-chart';

type CriticalStatus = 'Crítico' | 'En riesgo' | 'En curso';
type VarianceTone = 'positive' | 'negative';

export type CriticalPathItem = {
  id: string;
  activity: string;
  owner: string;
  window: string;
  impact: string;
  status: CriticalStatus;
};

export type CostRow = {
  concept: string;
  unit: string;
  budget: string;
  committed: string;
  variance: string;
  tone: VarianceTone;
};

export type MaterialRow = {
  material: string;
  projected: string;
  consumed: string;
  variance: string;
  tone: VarianceTone;
};

export type CuringWindow = {
  title: string;
  body: string;
  detail: string;
};

/** Demo data around the program: dashboard curve and critical path, curing, costs and materials. */
export type Schedule = {
  curve: CurvePoint[];
  curing: CuringWindow;
  criticalPath: CriticalPathItem[];
  costs: CostRow[];
  materials: MaterialRow[];
};

export const criticalTone: Record<CriticalStatus, BadgeTone> = {
  Crítico: 'danger',
  'En riesgo': 'warning',
  'En curso': 'primary',
};

export function varianceClass(tone: VarianceTone): string {
  return tone === 'negative' ? 'text-right text-danger' : 'text-right text-success';
}
