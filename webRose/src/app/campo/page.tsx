import type { Metadata } from 'next';
import { FieldPage } from '@/features/field';

export const metadata: Metadata = {
  title: 'Campo',
};

export default function CampoPage() {
  return <FieldPage />;
}
