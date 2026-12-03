import type { BadgeTone } from '@/shared/ui/badge';

export type ProjectStatus = 'En obra' | 'En riesgo' | 'En pausa';

export type Project = {
  id: string;
  name: string;
  location: string;
  phase: string;
  /** Physical progress, 0-100. */
  physical: number;
  /** Financial progress, 0-100. */
  financial: number;
  /** Physical minus financial, in percentage points. */
  deviation: number;
  status: ProjectStatus;
  updated: string;
};

export const projectStatusTone: Record<ProjectStatus, BadgeTone> = {
  'En obra': 'success',
  'En riesgo': 'danger',
  'En pausa': 'neutral',
};
