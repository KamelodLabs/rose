'use server';
import { readProgramFile } from '../lib/program-import';
import type { Activity } from '@/shared/continuity/project';

export async function readLinkedPlan(
  file: File,
  start: string,
): Promise<{ rows: Activity[]; message: string }> {
  if (
    process.env.NODE_ENV !== 'development' ||
    !process.env.DUSPINE_LOCAL_ORIGIN ||
    file.size > 8 * 1024 * 1024
  )
    return { rows: [], message: 'Elige un archivo de hasta 8 MB.' };
  const result = readProgramFile(new Uint8Array(await file.arrayBuffer()));
  if (!result.ok) return { rows: [], message: result.message };
  const first = result.program.calendar.startsOn || start;
  if (!first || !Number.isFinite(Date.parse(first)))
    return { rows: [], message: 'Indica la fecha de inicio y vuelve a seleccionar el libro.' };
  const activities = result.program.activities;
  const ids = new Map(activities.map((a) => [a.id, crypto.randomUUID()]));
  let omitted = 0;
  const rows = activities.map((a) => {
    const duration = Math.max(1, Math.ceil(a.durationDays));
    const due = new Date(first);
    due.setUTCDate(due.getUTCDate() + a.startDay + duration - 2);
    const links = a.predecessors.filter(
      (p) =>
        p.type === 'FS' &&
        Number.isInteger(p.lagDays) &&
        Math.abs(p.lagDays) <= 365 &&
        ids.has(p.activityId),
    );
    omitted += a.predecessors.length - links.length;
    const after = links.map((p) => ids.get(p.activityId)!);
    const lags = Object.fromEntries(links.map((p) => [ids.get(p.activityId)!, p.lagDays]));
    return {
      id: ids.get(a.id)!,
      title: a.name,
      duration,
      due: due.toISOString().slice(0, 10),
      blocked: false,
      after,
      ...(links.length && { plan: { lags } }),
    };
  });
  return {
    rows,
    message:
      result.sheetName +
      (omitted
        ? ' · Relaciones omitidas: ' +
          omitted +
          '. Solo se admiten vínculos fin a inicio con desfases enteros de hasta 365 días.'
        : ' · Fechas y vínculos fin a inicio'),
  };
}
