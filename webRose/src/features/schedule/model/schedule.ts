import type { BadgeTone } from '@/shared/ui/badge';
import type { CurvePoint } from '@/shared/ui/s-curve-chart';

type CriticalStatus = 'Crítico' | 'En riesgo' | 'En curso';
type MilestoneStatus = 'Completado' | 'En curso' | 'En riesgo' | 'Pendiente';
type VarianceTone = 'positive' | 'negative';

export type CriticalPathItem = {
  id: string;
  activity: string;
  owner: string;
  window: string;
  impact: string;
  status: CriticalStatus;
};

export type Milestone = {
  id: string;
  name: string;
  window: string;
  progress: number;
  status: MilestoneStatus;
  float: string;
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

/** Everything the schedule view needs for the active project. */
export type Schedule = {
  curve: CurvePoint[];
  curing: CuringWindow;
  milestones: Milestone[];
  criticalPath: CriticalPathItem[];
  costs: CostRow[];
  materials: MaterialRow[];
};

export const criticalTone: Record<CriticalStatus, BadgeTone> = {
  Crítico: 'danger',
  'En riesgo': 'warning',
  'En curso': 'primary',
};

export const milestoneTone: Record<MilestoneStatus, BadgeTone> = {
  Completado: 'success',
  'En curso': 'primary',
  'En riesgo': 'danger',
  Pendiente: 'neutral',
};

export function varianceClass(tone: VarianceTone): string {
  return tone === 'negative' ? 'text-right text-danger' : 'text-right text-success';
}
