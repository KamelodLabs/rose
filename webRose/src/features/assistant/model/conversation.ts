import type { IconName } from '@/shared/ui/icon';

/** Work Dosp does on a question before it answers, each with its own state and sign. */
export type AgentStep = 'reading' | 'building';

export type ChatLink = {
  href: string;
  label: string;
};

/** A hand-written answer the demo assistant gives to a known prompt. */
export type AgentReply = {
  resolve?: (prompt: string) => { text: string; link: ChatLink } | undefined;
  prompt: string;
  /** Short name on the suggestion chip; the chip still asks the full `prompt`. */
  label: string;
  /** Glyph on the suggestion chip. */
  icon?: IconName;
  /** Lowercase, accent-free words that also route a free-form question to this answer. */
  keywords: string[];
  text: string;
  link?: ChatLink;
  /**
   * What Dosp does before it answers, in order: it reads the files an answer comes from, such as
   * the logbook, and builds what was asked for, such as a report.
   */
  steps?: AgentStep[];
};

/** A file attached to a question. The composer hands the original to the local vault. */
export type ChatFile = { source?: File; doc?: string; name: string; kind: 'image' | 'file' };

export type ChatMessage = {
  result?: import('react').ReactNode;
  id: string;
  role: 'agent' | 'user';
  text: string;
  link?: ChatLink;
  /** Files the user attached to the question. */
  files?: ChatFile[];
};

export const fallbackReply: Pick<ChatMessage, 'text' | 'link'> = {
  text: 'No encuentro una respuesta en los registros locales. Consulta el programa, las incidencias, los avances o las alertas.',
  link: { href: '/resumen', label: 'Revisar resumen' },
};

function normalize(value: string): string {
  return value.toLocaleLowerCase('es-MX').normalize('NFD').replace(/\p{M}/gu, '').trim();
}

/** Picks the prepared answer for a prompt: exact prompt first, then keywords, else the fallback. */
export function findReply(
  prompt: string,
  replies: AgentReply[],
): Pick<AgentReply, 'text' | 'link' | 'steps'> {
  const query = normalize(prompt);
  const resolved = replies[0]?.resolve?.(prompt);
  if (resolved) return resolved;
  const match =
    replies.find((reply) => normalize(reply.prompt) === query) ??
    replies.find((reply) => reply.keywords.some((keyword) => query.includes(keyword)));
  return match ? { text: match.text, link: match.link, steps: match.steps } : fallbackReply;
}
