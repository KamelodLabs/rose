'use client';

import { useEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import { cn } from '@/shared/lib/cn';
import { AgentOrb, type OrbHandle, type OrbState } from '@/shared/ui/agent-orb';
import { Icon } from '@/shared/ui/icon';
import { useAgentConversation } from '../hooks/use-agent-conversation';
import type { AgentReply, ChatFile, ChatLink } from '../model/conversation';
import { AgentMessage, MessageLink, RichText, ThinkingStage, UserMessage } from './chat-messages';
import { Composer } from './composer';
import type { HorizonHandle } from './grain-horizon';

const stateLabel: Record<OrbState, string> = {
  idle: 'en espera',
  listening: 'escuchando',
  thinking: 'pensando',
  reading: 'leyendo',
  building: 'construyendo',
  speaking: 'respondiendo',
};

/** Order of an element in the opening's entry, see the `rise` utility. */
function riseAt(index: number): CSSProperties {
  return { '--rise': index } as CSSProperties;
}

type Suggestion = Pick<AgentReply, 'prompt' | 'label' | 'icon'>;

/**
 * Prepared questions as short chips; each one asks its full prompt. On small screens they stay on
 * one line that scrolls sideways instead of stacking under the composer.
 */
function SuggestionChips({
  suggestions,
  onSend,
  className,
}: {
  suggestions: Suggestion[];
  onSend: (prompt: string) => void;
  className?: string;
}) {
  if (suggestions.length === 0) return null;
  return (
    <div
      className={cn(
        'flex gap-2 overflow-x-auto [mask-image:linear-gradient(to_right,#000_85%,transparent)] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:[mask-image:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
      aria-label="Consultas sugeridas"
      role="group"
    >
      {suggestions.map(({ prompt, label, icon }) => (
        <button
          key={prompt}
          type="button"
          title={prompt}
          onClick={() => onSend(prompt)}
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-line py-1.5 pl-2.5 pr-3.5 text-[13px] text-muted transition-[color,background-color,border-color] duration-200 hover:border-control-line hover:bg-raised hover:text-ink"
        >
          {icon ? <Icon name={icon} size={16} /> : null}
          {label}
        </button>
      ))}
    </div>
  );
}

type GreetingProps = {
  orb: OrbState;
  /** For the conversation to tell the orb what it hears. */
  orbRef: Ref<OrbHandle>;
  greeting: string;
  intro: string;
  introLink?: ChatLink;
};

/**
 * The orb in its halo of grain, the greeting and its one-line opening reading. The halo spills
 * behind the text, which is positioned so it paints above it.
 */
function Greeting({ orb, orbRef, greeting, intro, introLink }: GreetingProps) {
  return (
    <header className="flex flex-col items-center overflow-x-clip pt-8 text-center sm:pt-[clamp(1.5rem,8vh,4.5rem)]">
      <AgentOrb
        ref={orbRef}
        state={orb}
        size={184}
        halo={2.1}
        label={`Asistente de obra, ${stateLabel[orb]}`}
        className="rise"
      />
      <h1
        className="rise relative mt-10 text-[2.25rem] font-semibold leading-[1.05] tracking-[-0.035em] text-ink sm:text-[2.75rem]"
        style={riseAt(1)}
      >
        {greeting}
      </h1>
      <p
        className="rise relative mt-3 max-w-[40rem] text-[15px] leading-relaxed text-muted sm:text-base"
        style={riseAt(2)}
      >
        <span className="sr-only">Asistente: </span>
        <RichText text={intro} />
        {introLink ? (
          <>
            {' '}
            <MessageLink link={introLink} />
          </>
        ) : null}
      </p>
    </header>
  );
}

type AgentChatProps = {
  greeting: string;
  /** One-line opening reading; `**…**` marks what to read first. */
  intro: string;
  /** Where the opening reading continues, such as the full dashboard. */
  introLink?: ChatLink;
  replies: AgentReply[];
};

/**
 * Home conversation with the assistant: orb, opening reading, composer and replies. The orb at the
 * top listens while the user types or dictates, and hears every key and every word dictated; it
 * nods when a question is sent. Dosp thinks on a stage in the conversation itself, where the answer
 * will appear, because the top scrolls away as the conversation grows.
 */
export function AgentChat({ greeting, intro, introLink, replies }: AgentChatProps) {
  const { messages, phase, steps, busy, send } = useAgentConversation(replies);
  const [draft, setDraft] = useState('');
  const [dictating, setDictating] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const orbRef = useRef<OrbHandle>(null);
  const horizonRef = useRef<HorizonHandle>(null);
  const orb: OrbState = draft.trim() || dictating ? 'listening' : 'idle';

  // Every key typed or word dictated flicks the orb round, spreads its halo and stirs the horizon
  // under the field; clearing the field once a question is sent does not.
  function changeDraft(value: string) {
    if (value) {
      orbRef.current?.hear();
      horizonRef.current?.stir();
    }
    setDraft(value);
  }

  // A question sent: the orb nods and a pulse runs along the horizon.
  function ask(prompt: string, files?: ChatFile[]) {
    if (!busy && prompt.trim()) {
      orbRef.current?.nod();
      horizonRef.current?.surge();
    }
    send(prompt, files);
  }
  const asked = new Set(messages.filter((m) => m.role === 'user').map((m) => m.text));
  const suggestions = replies.filter((reply) => !asked.has(reply.prompt));
  const started = messages.length > 0;

  useEffect(() => {
    if (messages.length === 0) return;
    endRef.current?.scrollIntoView?.({ block: 'end', behavior: 'smooth' });
  }, [messages.length, busy]);

  return (
    <div className="relative mx-auto flex w-full max-w-[46rem] flex-col">
      <Greeting orb={orb} orbRef={orbRef} greeting={greeting} intro={intro} introLink={introLink} />

      <section
        aria-label="Conversación"
        role="log"
        className={cn('relative flex flex-col gap-7', started && 'mt-12')}
      >
        {messages.map((message, index) =>
          message.role === 'user' ? (
            <UserMessage key={message.id} text={message.text} files={message.files} />
          ) : (
            <AgentMessage
              key={message.id}
              text={message.text}
              link={message.link}
              state={phase === 'speaking' && index === messages.length - 1 ? 'speaking' : 'idle'}
            />
          ),
        )}
        {busy ? <ThinkingStage phase={phase} steps={steps} /> : null}
        {/* Once the conversation starts, the questions left follow the last reply once it is in. */}
        {started && !busy ? (
          <SuggestionChips
            suggestions={suggestions}
            onSend={ask}
            className="rise pl-10 [--rise:12]"
          />
        ) : null}
      </section>

      <Composer
        draft={draft}
        onDraftChange={changeDraft}
        onSend={ask}
        busy={busy}
        fade={started}
        horizonRef={horizonRef}
        onListenChange={setDictating}
      >
        {/* Positioned, so the chips paint over the horizon where a short screen brings it up. */}
        {started ? null : (
          <SuggestionChips
            suggestions={suggestions}
            onSend={ask}
            className="rise relative mt-4 sm:justify-center [--rise:3]"
          />
        )}
      </Composer>
      {/* Scroll target below the composer, offset like its sticky bottom so it never covers a reply. */}
      <div
        ref={endRef}
        className="scroll-mb-[calc(5rem+env(safe-area-inset-bottom))] lg:scroll-mb-6"
      />
    </div>
  );
}
