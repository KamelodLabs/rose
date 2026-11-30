import type { Metadata } from 'next';
import { SchedulePage } from '@/features/schedule';

export const metadata: Metadata = {
  title: 'Programa',
};

export default function ProgramaPage() {
  return <SchedulePage />;
}
