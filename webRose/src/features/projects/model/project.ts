import type { BadgeTone } from '@/shared/ui/badge';

/**
 * An obra: what the workspace is scoped to. Its programs, and later its field records and
 * evidence, are saved under its id. Stored in the local database (DEC-030) until apiRose has it.
 */
export type Project = {
  id: string;
  name: string;
  /** Where it is, as people say it: `Monterrey, N.L.`. */
  location: string | null;
};

export const PROJECT_NAME_MAX = 80;
export const PROJECT_LOCATION_MAX = 80;

/** What saving an obra's name and place did, for the form that asked. */
export type ProjectFormState =
  { status: 'idle' } | { status: 'error'; message: string } | { status: 'saved'; id: string };

export const idleProjectForm: ProjectFormState = { status: 'idle' };

/** Gives the obra in view: its id, or the first one when the id is no obra's. */
export type ChooseAction = (id: string) => Promise<void>;

/** Creates an obra, or renames the one whose `id` the form carries. */
export type SaveAction = (state: ProjectFormState, data: FormData) => Promise<ProjectFormState>;

export type ProjectStatus = 'En obra' | 'En riesgo' | 'En pausa';

/** An obra of the demo portfolio on /resumen (out of the menu, DEC-016), with invented figures. */
export type PortfolioProject = {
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
