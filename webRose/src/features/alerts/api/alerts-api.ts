import { fromFixture } from '@/shared/lib/mock-api';
import type { Alert } from '../model/alert';
import { alertsFixture } from './fixtures';

/** Alerts of the active project, newest first. */
export function getAlerts(): Promise<Alert[]> {
  return fromFixture(alertsFixture);
}
