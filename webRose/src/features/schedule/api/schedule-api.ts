import { fromFixture } from '@/shared/lib/mock-api';
import type { Schedule } from '../model/schedule';
import { scheduleFixture } from './fixtures';

/** The dashboard's demo progress curve and critical path for the active project. */
export function getSchedule(): Promise<Schedule> {
  return fromFixture(scheduleFixture);
}
