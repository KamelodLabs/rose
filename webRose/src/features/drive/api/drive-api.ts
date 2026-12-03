import { fromFixture } from '@/shared/lib/mock-api';
import type { DriveIndex } from '../model/drive';
import { driveFixture } from './fixtures';

export function getDriveIndex(): Promise<DriveIndex> {
  return fromFixture(driveFixture);
}
