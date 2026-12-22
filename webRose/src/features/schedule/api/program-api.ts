import { io } from 'next/cache';
import { getDatabase } from '@/shared/lib/database';
import { dayOf } from '../model/program-format';
import { activityEndDay, isCritical, type ProgramView } from '../model/program';
import { listPrograms, listRevisions, selectRevision } from './program-repository';

/** What the address asks for: `?programa=<id>&revision=<n>`. */
export type ProgramRequest = { program?: string; revision?: string };

function revisionNumber(value: string | undefined): number | null {
  return value !== undefined && /^\d{1,6}$/.test(value) ? Number(value) : null;
}

/**
 * The obra's programs and a revision of the one in view: the program asked for when it is one of
 * the obra's, otherwise the first open one; the revision asked for when it has one, otherwise the
 * one in force, otherwise its draft. Read from the local database on every request.
 */
export async function getProgramView(
  projectId: string,
  requested: ProgramRequest = {},
): Promise<ProgramView> {
  // node:sqlite reads synchronously: io() keeps the read out of the prerendered shell.
  await io();
  const database = getDatabase();
  const programs = listPrograms(database, projectId);
  const current =
    programs.find((program) => program.id === requested.program) ??
    programs.find((program) => program.state !== 'cerrado') ??
    programs[0];
  if (!current) return { programs, currentId: null, revisions: [], revision: null };
  const number = revisionNumber(requested.revision);
  const revision =
    (number === null ? null : selectRevision(database, projectId, current.id, number)) ??
    selectRevision(database, projectId, current.id);
  const revisions = listRevisions(database, projectId, current.id);
  const older = revisions.find((item) => item.revision < (revision?.revision ?? 0));
  const previous = older
    ? selectRevision(database, projectId, current.id, older.revision)?.program
    : undefined;
  return { programs, currentId: current.id, revisions, revision, previous };
}

/** An activity of a program in force, for another module to point at, such as an incidencia. */
export type ActivityOption = {
  program: string;
  name: string;
  critical: boolean;
  underWay: boolean;
};

/** Under way and critical first, then under way, then the rest in the programs' order. */
function rankOf(option: ActivityOption): number {
  if (!option.underWay) return 2;
  return option.critical ? 0 : 1;
}

/**
 * The activities of the obra's programs in force, each from its revision in force, as an
 * incidencia can point at them (DEC-033): those under way `today` first, critical first among
 * them, then the rest in the programs' order. None while no program is in force.
 */
export async function getActivityOptions(
  projectId: string,
  today: string,
): Promise<ActivityOption[]> {
  await io();
  const database = getDatabase();
  return listPrograms(database, projectId)
    .filter((program) => program.state === 'vigente')
    .flatMap((program) => {
      const revision = selectRevision(database, projectId, program.id, 'vigente');
      if (!revision) return [];
      const { startsOn } = revision.program.calendar;
      const day = startsOn ? dayOf(startsOn, today) : null;
      return revision.program.activities.map((activity) => ({
        program: program.name,
        name: activity.name,
        critical: isCritical(activity),
        underWay: day !== null && activity.startDay <= day && day <= activityEndDay(activity),
      }));
    })
    .sort((a, b) => rankOf(a) - rankOf(b));
}
