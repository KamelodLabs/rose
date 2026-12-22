import type { BadgeTone } from '@/shared/ui/badge';

export type AlertSeverity = 'critical' | 'high' | 'info';
type AlertStatus = 'Abierta' | 'En revisión' | 'Resuelta';

export type Alert = {
  id: string;
  severity: AlertSeverity;
  title: string;
  body: string;
  segment: string;
  time: string;
  project: string;
  status: AlertStatus;
};

export const severityLabel: Record<AlertSeverity, string> = {
  critical: 'Crítica',
  high: 'Alta',
  info: 'Informativa',
};

export const severityTone: Record<AlertSeverity, BadgeTone> = {
  critical: 'danger',
  high: 'warning',
  info: 'info',
};

export const targetSegments = [
  'Toda la obra',
  'Residencia de obra',
  'Superintendencia',
  'Cuadrillas y capataces',
  'Gerencia central',
];

/** An alert stays open until it is resolved; "En revisión" still needs attention. */
export function isOpen(alert: Pick<Alert, 'status'>): boolean {
  return alert.status !== 'Resuelta';
}
