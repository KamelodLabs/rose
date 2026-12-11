import { fromFixture } from '@/shared/lib/mock-api';
import type { Briefing } from '../model/briefing';
import { briefingFixture } from './fixtures';

/** Insights, logbook entries and delay patterns that feed the assistant workspace. */
export function getBriefing(): Promise<Briefing> {
  return fromFixture(briefingFixture);
}
