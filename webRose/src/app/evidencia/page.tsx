import type { Metadata } from 'next';
import { DrivePage, getDriveIndex } from '@/features/drive';
import { getActiveProject } from '@/features/projects';

export const metadata: Metadata = {
  title: 'Evidencia',
};

export default async function EvidenciaPage() {
  const [project, drive] = await Promise.all([getActiveProject(), getDriveIndex()]);
  return <DrivePage projectName={project?.name ?? 'la obra'} drive={drive} />;
}
