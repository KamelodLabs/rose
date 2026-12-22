'use server';

import { refresh } from 'next/cache';
import { cookies } from 'next/headers';
import { getDatabase } from '@/shared/lib/database';
import { PROJECT_LOCATION_MAX, PROJECT_NAME_MAX, type ProjectFormState } from '../model/project';
import {
  insertProject,
  listProjects,
  updateProject,
  type ProjectInput,
} from './project-repository';
import { ACTIVE_PROJECT_COOKIE } from './projects-api';

/** A year: the switcher remembers the obra until another is chosen. */
const REMEMBER_SECONDS = 60 * 60 * 24 * 365;

async function remember(id: string) {
  (await cookies()).set(ACTIVE_PROJECT_COOKIE, id, {
    path: '/',
    maxAge: REMEMBER_SECONDS,
    sameSite: 'lax',
    httpOnly: true,
  });
}

/** Puts an obra in view for every module. An id that is no obra's changes nothing. */
export async function chooseProject(id: string): Promise<void> {
  if (!listProjects(getDatabase()).some((project) => project.id === id)) return;
  await remember(id);
  refresh();
}

const squeeze = (value: FormDataEntryValue | null) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';

function inputOf(data: FormData): ProjectInput | string {
  const name = squeeze(data.get('name'));
  const location = squeeze(data.get('location'));
  if (!name) return 'Escribe el nombre de la obra.';
  if (name.length > PROJECT_NAME_MAX)
    return `El nombre admite hasta ${PROJECT_NAME_MAX} caracteres.`;
  if (location.length > PROJECT_LOCATION_MAX)
    return `La ubicación admite hasta ${PROJECT_LOCATION_MAX} caracteres.`;
  return { name, location: location || null };
}

const NAME_TAKEN = 'Ya hay una obra con ese nombre.';

/**
 * Creates an obra and puts it in view, or, when the form carries an `id`, renames that obra or
 * moves its place. Its id never changes, so what is saved under it stays with it.
 */
export async function saveProject(
  _previous: ProjectFormState,
  data: FormData,
): Promise<ProjectFormState> {
  const input = inputOf(data);
  if (typeof input === 'string') return { status: 'error', message: input };
  const database = getDatabase();
  const id = squeeze(data.get('id'));
  if (id) {
    const result = updateProject(database, id, input);
    if (result === 'not-found') return { status: 'error', message: 'Esa obra ya no existe.' };
    if (result === 'name-taken') return { status: 'error', message: NAME_TAKEN };
    refresh();
    return { status: 'saved', id };
  }
  const created = insertProject(database, input);
  if (created === 'name-taken') return { status: 'error', message: NAME_TAKEN };
  await remember(created);
  refresh();
  return { status: 'saved', id: created };
}
