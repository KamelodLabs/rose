export { describeGap } from './model/overview';

export function incidentStatus(value: string) {
  if (value === 'closed') return 'Cerrada';
  return value === 'attending' ? 'En atención' : 'Abierta';
}
