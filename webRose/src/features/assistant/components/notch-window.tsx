'use client';

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { Icon } from '@/shared/ui/icon';
import type { AgentPhase } from '../hooks/use-agent-conversation';
import type { AgentReply, AgentStep, ChatMessage } from '../model/conversation';
import { ChatTurns } from './chat-messages';
import { SuggestionChips } from './suggestion-chips';

/** Order of a part of the window in its entry, once the black has started to open (globals.css). */
function partAt(index: number): CSSProperties {
  return { '--part': index } as CSSProperties;
}

type NotchComposerProps = {
  busy: boolean;
  onSend: (prompt: string) => void;
  fieldRef: Ref<HTMLInputElement>;
};

/** The window's field: one line and a send button. While Dosp works it keeps the draft. */
function NotchComposer({ busy, onSend, fieldRef }: NotchComposerProps) {
  const fieldId = useId();
  const [draft, setDraft] = useState('');
  const canSend = draft.trim().length > 0 && !busy;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) return;
    onSend(draft);
    setDraft('');
  }

  return (
    <form
      onSubmit={submit}
      className="dosp-notch__part flex shrink-0 items-center gap-2 p-3"
      style={partAt(2)}
    >
      <label htmlFor={fieldId} className="sr-only">
        Pregunta para Dosp
      </label>
      <input
        ref={fieldRef}
        id={fieldId}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Pregúntale a Dosp…"
        autoComplete="off"
        enterKeyHint="send"
        className="h-11 min-w-0 flex-1 rounded-full border border-line bg-raised px-4 text-base text-ink placeholder:text-muted/80 sm:text-[15px]"
      />
      <button
        type="submit"
        aria-label="Enviar pregunta"
        disabled={!canSend}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-agent text-on-agent transition-[background-color,color] duration-200 disabled:bg-[color-mix(in_oklab,var(--ink)_8%,transparent)] disabled:text-muted"
      >
        <Icon name="send" size={18} />
      </button>
    </form>
  );
}

type NotchWindowProps = {
  id: string;
  open: boolean;
  /** Dosp's name, whose letters fly between the shut notch and this header. */
  name: ReactNode;
  /** The module in view, named in the header. */
  place?: string;
  conversation: { messages: ChatMessage[]; phase: AgentPhase; steps: AgentStep[]; busy: boolean };
  suggestions: AgentReply[];
  onAsk: (prompt: string) => void;
  onClose: () => void;
  fieldRef: Ref<HTMLInputElement>;
};

/**
 * The chat window the notch opens into: Dosp's name and the module in view on top, the
 * conversation, and a field at the foot. Its parts come in once the black has started to open and
 * leave first when it folds; shut, it is inert. Escape closes it.
 */
export function NotchWindow({
  id,
  open,
  name,
  place,
  conversation,
  suggestions,
  onAsk,
  onClose,
  fieldRef,
}: NotchWindowProps) {
  const { messages, phase, steps, busy } = conversation;
  const logRef = useRef<HTMLDivElement>(null);

  // Each question sent and each answer in keeps the end of the conversation in view.
  useEffect(() => {
    const log = logRef.current;
    if (!log || messages.length === 0) return;
    const result = log
      .querySelectorAll<HTMLElement>('.studio-result')
      .item(messages.length / 2 - 1);
    log.scrollTo?.({
      top: result
        ? log.scrollTop + result.getBoundingClientRect().top - log.getBoundingClientRect().top - 12
        : log.scrollHeight,
      behavior: 'auto',
    });
  }, [messages.length, busy]);

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') onClose();
  }

  return (
    <section
      id={id}
      role="dialog"
      aria-labelledby={`${id}-title`}
      inert={!open}
      aria-hidden={!open}
      onKeyDown={onKeyDown}
      className="dosp-notch__window"
    >
      <header className="flex h-14 shrink-0 items-center gap-2 pl-5 pr-3">
        <h2 id={`${id}-title`} className="flex min-w-0 items-center gap-3">
          {name}
          <span className="sr-only">Dosp</span>
          {place ? (
            <span
              className="dosp-notch__part truncate font-sans text-[13px] font-medium text-muted"
              style={partAt(0)}
            >
              {place}
            </span>
          ) : null}
        </h2>
        <button
          type="button"
          aria-label="Cerrar el chat con Dosp"
          onClick={onClose}
          className="dosp-notch__part ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors duration-200 hover:bg-[color-mix(in_oklab,var(--ink)_8%,transparent)] hover:text-ink"
          style={partAt(0)}
        >
          <Icon name="x" size={18} />
        </button>
      </header>

      <div
        ref={logRef}
        role="log"
        aria-label="Conversación con Dosp"
        className="dosp-notch__part flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-5 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={partAt(1)}
      >
        {messages.length === 0 ? (
          <p className="text-[15px] leading-relaxed text-muted">
            Pregúntame sin salir de {place ?? 'esta página'}.
          </p>
        ) : null}
        <ChatTurns messages={messages} phase={phase} steps={steps} busy={busy} />
        {busy ? null : <SuggestionChips suggestions={suggestions} onSend={onAsk} />}
      </div>

      <NotchComposer busy={busy} onSend={onAsk} fieldRef={fieldRef} />
    </section>
  );
}
