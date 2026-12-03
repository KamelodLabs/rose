import type { BadgeTone } from '@/shared/ui/badge';
import type { AgentReply } from './conversation';

type Trend = 'up' | 'down' | 'steady';

export type Insight = {
  id: string;
  title: string;
  body: string;
  signal: string;
};

export type LogEntry = {
  id: string;
  author: string;
  time: string;
  body: string;
  capture: string;
};

export type DelayPattern = {
  id: string;
  title: string;
  occurrences: string;
  impact: string;
  detail: string;
  trend: Trend;
};

/** The assistant workspace for the active project: static, hand-written demo content. */
export type Briefing = {
  /** One-line opening reading on the home conversation; `**…**` marks what to read first. */
  intro: string;
  insights: Insight[];
  logEntries: LogEntry[];
  delayPatterns: DelayPattern[];
  sources: string[];
  promptSuggestions: string[];
  agentReplies: AgentReply[];
};

export const trendTone: Record<Trend, BadgeTone> = {
  up: 'danger',
  steady: 'warning',
  down: 'success',
};

export const trendLabel: Record<Trend, string> = {
  up: 'Aumenta',
  steady: 'Estable',
  down: 'Baja',
};
