export function issueCode(number: number) {
  return 'INC-' + String(number).padStart(3, '0');
}
export function countLabel(n: number, singular: string, plural: string) {
  return n + ' ' + (n === 1 ? singular : plural);
}
export function fieldMeasure(progress?: number) {
  return progress === undefined ? 'Registro móvil' : progress + '%';
}
