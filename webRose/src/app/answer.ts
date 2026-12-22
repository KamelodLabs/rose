import { fieldMeasure, countLabel } from '@/shared/lib/record-labels';
import type { Workspace, RecordEntry } from './journal';

function normalized(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
}
function reply(text: string, href: string, label: string) {
  return { text, link: { href, label } };
}
function incident(work: Workspace, number: number) {
  const row = work.issues.find((i) => i.number === number);
  if (!row)
    return reply(
      'No encuentro ese folio en ' + work.name + '.',
      '/evidencia',
      'Buscar en evidencia',
    );
  const state =
    row.status === 'closed' ? 'Cerrada' : row.status === 'attending' ? 'En atención' : 'Abierta';
  return reply(
    `${row.title} · ${row.place} · ${state}`,
    '/evidencia?incidencia=' + number,
    'Abrir incidencia',
  );
}
function activity(query: string, work: Workspace, records: RecordEntry[]) {
  const matches = work.activities.filter((row) => query.includes(normalized(row.name)));
  if (!matches.length) return;
  const [row] = matches;
  if (!row || matches.length > 1)
    return reply(
      'Encontré varias partidas. Selecciona la actividad en el programa.',
      '/programa',
      'Revisar partidas',
    );
  const key = JSON.stringify([row.program, row.name]);
  const latest = records.find((r) => r.activity === key);
  const progress = latest
    ? `${fieldMeasure(latest.progress)} registrado · ${latest.body}`
    : 'Sin avance registrado.';
  return reply(
    `${row.name} · ${row.program}. ${progress}`,
    '/campo?actividad=' + encodeURIComponent(key),
    'Registrar avance de esta actividad',
  );
}
export function answer(prompt: string, work: Workspace, records: RecordEntry[]) {
  const q = normalized(prompt);
  const folio = q.match(/\binc(?:idencia)?[\s#-]*(\d+)\b/);
  if (folio) return incident(work, Number(folio[1]));
  const match = activity(q, work, records);
  if (match) return match;
  if (/informe|reporte|exportar|resumen/.test(q))
    return reply(
      `${work.name}: el reporte reúne ${countLabel(work.activities.length, 'actividad', 'actividades')}, ${countLabel(work.issues.length, 'incidencia', 'incidencias')} y ${countLabel(records.length, 'registro local', 'registros locales')}. Revísalo antes de descargarlo.`,
      '/resumen',
      'Revisar y descargar',
    );
  if (/cargar|subir|importar|excel/.test(q))
    return reply(
      'Selecciona tu archivo Excel y comprueba las diferencias antes de activar el programa.',
      '/programa',
      'Abrir programa',
    );
  if (/crear|registrar|agregar|anotar|reportar/.test(q)) return capture(q);
  if (/sin avance|sin reporte/.test(q)) {
    const missing = work.activities.filter(
      (a) => !records.some((r) => r.activity === JSON.stringify([a.program, a.name])),
    );
    return reply(
      `${countLabel(missing.length, 'actividad', 'actividades')} sin registro en este navegador. ${missing
        .slice(0, 5)
        .map((a) => a.name)
        .join(' · ')}`,
      '/campo',
      'Registrar avance',
    );
  }
}
function capture(q: string) {
  if (/incidencia|problema|foto/.test(q))
    return reply(
      'Documenta el hallazgo con ubicación, prioridad y evidencia.',
      '/evidencia',
      'Documentar incidencia',
    );
  if (/alerta|aviso/.test(q))
    return reply(
      'Prepara el aviso y selecciona la prioridad. Se guardará solo en este navegador.',
      '/alertas',
      'Crear alerta',
    );
  if (/avance|bitacora|campo/.test(q))
    return reply(
      'Registra el porcentaje acumulado y la observación de campo.',
      '/campo',
      'Registrar avance',
    );
}
