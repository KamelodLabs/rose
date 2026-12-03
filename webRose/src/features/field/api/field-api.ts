import { fromFixture } from '@/shared/lib/mock-api';
import type { FieldTask } from '../model/field-task';
import { fieldTasksFixture } from './fixtures';

/** Field tasks of the current shift for the active project. */
export function getFieldTasks(): Promise<FieldTask[]> {
  return fromFixture(fieldTasksFixture);
}
