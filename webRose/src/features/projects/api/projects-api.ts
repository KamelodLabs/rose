import { fromFixture } from '@/shared/lib/mock-api';
import type { Project } from '../model/project';
import { projectsFixture } from './fixtures';

export function getProjects(): Promise<Project[]> {
  return fromFixture(projectsFixture);
}

/**
 * The project the workspace is scoped to. Until sessions exist, it is the first project in the
 * portfolio; the switcher in the shell is visual only.
 */
export async function getActiveProject(): Promise<Project> {
  const [first] = await getProjects();
  if (!first) throw new Error('No hay proyectos disponibles.');
  return first;
}
