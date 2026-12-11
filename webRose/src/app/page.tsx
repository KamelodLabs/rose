import type { Metadata } from 'next';
import { AgentChat, getBriefing } from '@/features/assistant';

export const metadata: Metadata = {
  title: 'Dosp',
};

/**
 * The home is the conversation itself. The shell's top bar floats over it without a bar, so the
 * project switcher and the alerts stay at the top and the middle is left to the assistant.
 */
export default async function HomePage() {
  const briefing = await getBriefing();

  return (
    <AgentChat
      greeting="Hola, Uziel."
      intro={briefing.intro}
      introLink={{ href: '/resumen', label: 'Ver resumen' }}
      replies={briefing.agentReplies}
    />
  );
}
