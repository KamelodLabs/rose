import type { Metadata } from 'next';
import { AssistantPage, getBriefing } from '@/features/assistant';

export const metadata: Metadata = {
  title: 'Asistente',
};

export default async function AsistentePage() {
  const briefing = await getBriefing();
  return <AssistantPage briefing={briefing} />;
}
