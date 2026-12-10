import type { Metadata } from 'next';
import { DrivePage } from '@/features/drive';
import { FirstProject, getActiveProject, saveProject } from '@/features/projects';

export const metadata: Metadata = {
  title: 'Evidencia',
};

/**
 * The evidence of the obra in view. It comes out of the field reports (DEC-021), not stored yet,
 * so every obra starts with none; with no obra, the form to create one.
 */
export default async function EvidenciaPage() {
  const project = await getActiveProject();
  if (!project) {
    return (
      <>
        <h1 className="sr-only">Evidencia de obra</h1>
        <FirstProject save={saveProject} />
      </>
    );
  }
  return (
    <DrivePage projectName={project.name} drive={{ folders: [], documents: [], activity: [] }} />
  );
}
