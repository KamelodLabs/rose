import type { Metadata } from 'next';
import { FieldPage, getFieldTasks } from '@/features/field';
import { getActiveProject } from '@/features/projects';

export const metadata: Metadata = {
  title: 'Campo',
};

export default async function CampoPage() {
  const [project, tasks] = await Promise.all([getActiveProject(), getFieldTasks()]);
  return <FieldPage projectName={project.name} tasks={tasks} />;
}
