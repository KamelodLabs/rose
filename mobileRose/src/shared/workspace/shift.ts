export const fields = {
  location: 'Ubicación',
  shift: 'Turno',
  weather: 'Condiciones',
  trade: 'Cuadrilla',
  people: 'Personas',
  hours: 'Horas por persona',
  equipment: 'Equipos',
  materials: 'Materiales',
};
export type Shift = Partial<Record<keyof typeof fields, string>>;
export const keys = Object.keys(fields) as (keyof Shift)[];
export function validShift(value?: Shift) {
  if (value === undefined) return true;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.entries(value).every(
    ([k, v]) => Object.hasOwn(fields, k) && typeof v === 'string' && v.length <= 180,
  );
}
export function shiftText(value?: Shift) {
  if (!value) return '';
  return keys
    .filter((k) => value[k]?.trim())
    .map((k) => fields[k] + ': ' + value[k]?.trim())
    .join(' · ');
}

export function asksShift(query: string) {
  return /datos de jornada|parte (?:diario|de jornada)|condiciones de (?:la )?jornada|personal en campo|turno de (?:la )?obra/i.test(
    query,
  );
}
export function shiftAnswer(row?: { title: string; date: string; shiftLog?: Shift; note: string }) {
  if (!row) return 'No hay registros con datos de jornada en este alcance.';
  return [
    'Último parte registrado · ' + row.title,
    new Date(row.date).toLocaleString('es-MX'),
    shiftText(row.shiftLog),
    row.note,
  ]
    .filter(Boolean)
    .join('\n');
}
