import { io } from 'next/cache';
import { cookies } from 'next/headers';
import { getDatabase } from '@/shared/lib/database';
import { fromFixture } from '@/shared/lib/mock-api';
import type { PortfolioProject, Project } from '../model/project';
import { projectsFixture } from './fixtures';
import { listProjects } from './project-repository';

/** The cookie that remembers the obra in view between visits. */
export const ACTIVE_PROJECT_COOKIE = 'duspine-obra';

/** The obras, read from the local database on every request. */
export async function getProjects(): Promise<Project[]> {
  // node:sqlite reads synchronously: io() keeps the read out of the prerendered shell.
  await io();
  return listProjects(getDatabase());
}

/**
 * The obra the workspace is scoped to: the one last chosen in the switcher, otherwise the first;
 * `null` while there is none yet.
 */
export async function getActiveProject(): Promise<Project | null> {
  const [jar, projects] = await Promise.all([cookies(), getProjects()]);
  const chosen = jar.get(ACTIVE_PROJECT_COOKIE)?.value;
  return projects.find((project) => project.id === chosen) ?? projects[0] ?? null;
}

/** The demo portfolio of /resumen: invented obras with their figures, not the switcher's. */
export function getDemoPortfolio(): Promise<PortfolioProject[]> {
  return fromFixture(projectsFixture);
}
