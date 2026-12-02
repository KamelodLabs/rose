import { fromFixture } from '@/shared/lib/mock-api';
import type { Kpi } from '../model/overview';
import { kpisFixture } from './fixtures';

/** Headline indicators of the active project for the current cut. */
export function getKpis(): Promise<Kpi[]> {
  return fromFixture(kpisFixture);
}
