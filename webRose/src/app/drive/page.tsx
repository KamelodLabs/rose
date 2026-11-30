import type { Metadata } from 'next';
import { DrivePage } from '@/features/drive';

export const metadata: Metadata = {
  title: 'Drive',
};

export default function DriveRoutePage() {
  return <DrivePage />;
}
