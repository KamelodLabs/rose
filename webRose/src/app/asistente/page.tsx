import type { Metadata } from 'next';
import { AssistantPage } from '@/features/assistant';

export const metadata: Metadata = {
  title: 'Asistente',
};

export default function AsistentePage() {
  return <AssistantPage />;
}
