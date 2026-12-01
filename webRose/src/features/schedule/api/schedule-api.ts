import { fromFixture } from '@/shared/lib/mock-api';
import type { Schedule } from '../model/schedule';
import { scheduleFixture } from './fixtures';

/** Master schedule, S-curve, critical path and cost control of the active project. */
export function getSchedule(): Promise<Schedule> {
  return fromFixture(scheduleFixture);
}
