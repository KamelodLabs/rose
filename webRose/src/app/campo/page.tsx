import type { Metadata } from 'next';
import { FieldPage } from '@/features/field';
import { FirstProject, getActiveProject, saveProject } from '@/features/projects';

export const metadata: Metadata = {
  title: 'Campo',
};

/**
 * The field of the obra in view. Field reports are not stored yet (they come from mobileRose,
 * DEC-021), so every obra starts with none; with no obra, the form to create one.
 */
export default async function CampoPage() {
  const project = await getActiveProject();
  if (!project) {
    return (
      <>
        <h1 className="sr-only">Campo</h1>
        <FirstProject save={saveProject} />
      </>
    );
  }
  return <FieldPage projectName={project.name} tasks={[]} />;
}
