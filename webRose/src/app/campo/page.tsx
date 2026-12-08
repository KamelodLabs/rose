import type { Metadata } from 'next';
import { FieldPage, getFieldTasks } from '@/features/field';

export const metadata: Metadata = {
  title: 'Campo',
};

export default async function CampoPage() {
  return <FieldPage tasks={await getFieldTasks()} />;
}
