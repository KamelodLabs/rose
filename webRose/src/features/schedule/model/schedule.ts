import type { BadgeTone } from '@/shared/ui/badge';
import type { CurvePoint } from '@/shared/ui/s-curve-chart';

type CriticalStatus = 'Crítico' | 'En riesgo' | 'En curso';

export type CriticalPathItem = {
  id: string;
  activity: string;
  owner: string;
  window: string;
  impact: string;
  status: CriticalStatus;
};

/** Demo data for the dashboard: its progress curve and critical path. */
export type Schedule = {
  curve: CurvePoint[];
  criticalPath: CriticalPathItem[];
};

export const criticalTone: Record<CriticalStatus, BadgeTone> = {
  Crítico: 'danger',
  'En riesgo': 'warning',
  'En curso': 'primary',
};
