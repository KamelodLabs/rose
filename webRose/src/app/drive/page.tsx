import type { Metadata } from 'next';
import { DrivePage, getDriveIndex } from '@/features/drive';
import { getActiveProject } from '@/features/projects';

export const metadata: Metadata = {
  title: 'Drive',
};

export default async function DriveRoutePage() {
  const [project, drive] = await Promise.all([getActiveProject(), getDriveIndex()]);
  return <DrivePage projectName={project.name} drive={drive} />;
}
