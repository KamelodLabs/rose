'use client';

import { Session } from './session';
import { useContext, useCallback, useEffect, useRef, useState } from 'react';
import {
  findReply,
  type AgentReply,
  type AgentStep,
  type ChatFile,
  type ChatMessage,
} from '../model/conversation';

/** Simulated delays: long enough to watch Dosp work, short enough not to annoy. */
export const THINKING_MS = 480;
/** Added for each step an answer takes: two sheets read, a wall of four courses built. */
export const STEP_MS: Record<AgentStep, number> = { reading: 3400, building: 3200 };
/** The thinking stage's exit: its sign falls away and the orb hops to its seat by the answer. */
export const LANDING_MS = 210;
export const SPEAKING_MS = 2600;

/**
 * Where a turn is: `thinking` while Dosp works on the question, then each of the answer's steps,
 * `reading` its files and `building` what was asked for, `landing` while its stage hands over to
 * the answer, `speaking` once the answer is in and `idle` between turns.
 */
export type AgentPhase = 'idle' | 'thinking' | AgentStep | 'landing' | 'speaking';

/**
 * Local demo conversation. Answers come from hand-written replies after a short pause; nothing is
 * sent anywhere. Files attached to a question stay with it, by name, and do not change the answer.
 * Swap `findReply` for the assistant endpoint when apiRose exposes one.
 */
export function useAgentConversation(replies: AgentReply[]) {
  const session = useContext(Session);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [phase, setPhase] = useState<AgentPhase>('idle');
  /** The steps the current turn takes before it answers. */
  const [steps, setSteps] = useState<AgentStep[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const nextId = useRef(0);
  const busy = phase !== 'idle' && phase !== 'speaking';

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const later = useCallback((action: () => void, delay: number) => {
    timers.current.push(setTimeout(action, delay));
  }, []);

  const send = useCallback(
    (prompt: string, files: ChatFile[] = []) => {
      const text = prompt.trim();
      if (text.length === 0 || busy) return;
      // A new question cancels the previous reply's "back to idle" timer.
      timers.current.splice(0).forEach(clearTimeout);
      const id = () => `m-${(nextId.current += 1)}`;
      const { steps: work = [], ...answer } = findReply(text, replies);
      const land = () => {
        setPhase('landing');
        later(() => {
          setMessages((current) => [...current, { id: id(), role: 'agent', ...answer }]);
          setPhase('speaking');
          later(() => setPhase('idle'), SPEAKING_MS);
        }, LANDING_MS);
      };
      // Each step of the answer in turn, then the landing.
      const run = (index: number) => {
        const step = work[index];
        if (!step) return land();
        setPhase(step);
        later(() => run(index + 1), STEP_MS[step]);
      };
      const attached = files.length > 0 ? { files } : {};
      setMessages((current) => [...current, { id: id(), role: 'user', text, ...attached }]);
      setSteps(work);
      setPhase('thinking');
      later(() => run(0), THINKING_MS);
    },
    [busy, later, replies],
  );

  if (session) {
    const phase = session.activity ?? 'idle';
    const steps: AgentStep[] =
      phase === 'building' ? ['reading', 'building'] : phase === 'reading' ? ['reading'] : [];
    return { ...session, phase: phase as AgentPhase, steps, busy: phase !== 'idle' };
  }
  return { messages, phase, steps, busy, send };
}
