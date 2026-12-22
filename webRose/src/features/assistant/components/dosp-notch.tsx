'use client';

import { usePathname } from 'next/navigation';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';
import { AgentOrb, type OrbState } from '@/shared/ui/agent-orb';
import { useAgentConversation, type AgentPhase } from '../hooks/use-agent-conversation';
import { useNotchDrag } from '../hooks/use-notch-drag';
import { moduleName, notchSuggestions, stackOffsets } from '../lib/notch';
import type { AgentReply } from '../model/conversation';
import { NotchWindow } from './notch-window';

/** Dosp's name as the notch spells it; `null` is the orb, standing for the o. */
const LETTERS = ['D', null, 's', 'p'] as const;

/**
 * Dosp as the o of the name, in Glacial like the home's and still, like an icon: at rest a
 * `listening` frame that faces the user; while it works, the pose of each step of the turn.
 */
const ORB_OF: Record<AgentPhase, OrbState> = {
  idle: 'listening',
  thinking: 'thinking',
  reading: 'reading',
  building: 'building',
  landing: 'speaking',
  speaking: 'speaking',
};

type NotchNameProps = {
  orb: OrbState;
  nameRef: RefObject<HTMLSpanElement | null>;
};

/**
 * Dosp's name in the window's header, each letter in a slot of its own: the letter flies to the
 * shut notch's stack and back while its slot keeps its place in the header to measure from. The o
 * is Dosp itself, 17px in the notch and in the header alike, a little larger than the letters, so
 * Dosp shows in its own name.
 */
function NotchName({ orb, nameRef }: NotchNameProps) {
  return (
    <span ref={nameRef} aria-hidden="true" className="dosp-notch__name">
      {LETTERS.map((letter, index) => (
        <span key={index} className="dosp-notch__slot">
          <span className="dosp-notch__glyph" style={{ '--i': index } as CSSProperties}>
            {letter ?? <AgentOrb size={17} state={orb} label="" />}
          </span>
        </span>
      ))}
    </span>
  );
}

/**
 * Gives each letter of the name its way from its slot in the header to its place in the shut
 * notch's stack, as `--sx`/`--sy`; the shut notch's box is the tab's. Measured again whenever the
 * viewport or the name's box changes, such as when the font arrives, and through `remeasureRef`
 * whenever the notch moves along the edge. The stack is committed before the notch shows
 * (`data-ready`, which also turns its transitions on), so the letters never fly in from the header
 * when the page loads.
 */
function useStackedName(
  rootRef: RefObject<HTMLElement | null>,
  nameRef: RefObject<HTMLElement | null>,
  tabRef: RefObject<HTMLElement | null>,
  remeasureRef: RefObject<() => void>,
) {
  useLayoutEffect(() => {
    const [root, name, tab] = [rootRef.current, nameRef.current, tabRef.current];
    if (!root || !name || !tab) return;
    const slots = [...name.children] as HTMLElement[];
    const measure = () => {
      const notch = tab.getBoundingClientRect();
      const offsets = stackOffsets(
        slots.map((slot) => slot.getBoundingClientRect()),
        notch,
      );
      slots.forEach((slot, index) => {
        const glyph = slot.firstElementChild as HTMLElement | null;
        glyph?.style.setProperty('--sx', `${offsets[index]?.x ?? 0}px`);
        glyph?.style.setProperty('--sy', `${offsets[index]?.y ?? 0}px`);
      });
    };
    measure();
    remeasureRef.current = measure;
    // Reading a box flushes the style, so the letters stand in the stack before transitions apply.
    root.getBoundingClientRect();
    root.dataset.ready = '';
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(name);
    window.addEventListener('resize', measure);
    return () => {
      remeasureRef.current = () => {};
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [rootRef, nameRef, tabRef, remeasureRef]);
}

type Conversation = ReturnType<typeof useAgentConversation>;

type NotchProps = {
  pathname: string;
  replies: AgentReply[];
  conversation: Conversation;
};

/**
 * The notch itself: a black body welded to the right edge of the screen that spells Dosp down its
 * middle, and a tab over it that opens it or, dragged, slides it up and down the edge. Open, the
 * same black unfolds into the chat window, as near the notch as the screen lets it, and the letters
 * fly into its header; the shape, the flares at its ends and the letters move on one spring
 * (globals.css). The field takes the focus as it opens, and the tab gets it back as it shuts.
 */
function Notch({ pathname, replies, conversation }: NotchProps) {
  const [open, setOpen] = useState(false);
  const windowId = useId();
  const hintId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLSpanElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const tabRef = useRef<HTMLButtonElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const remeasureRef = useRef<() => void>(() => {});
  // First, so the notch stands where it was left before the name is measured against it.
  const drag = useNotchDrag({ rootRef, trackRef, remeasureRef });
  useStackedName(rootRef, nameRef, tabRef, remeasureRef);

  useEffect(() => {
    if (open) fieldRef.current?.focus({ preventScroll: true });
  }, [open]);

  // The tab is inert while the window is open, so it takes the focus back once the window has shut.
  function close() {
    setOpen(false);
    drag.shut();
    requestAnimationFrame(() => tabRef.current?.focus({ preventScroll: true }));
  }

  const { messages, phase, send } = conversation;
  const asked = new Set(messages.filter((m) => m.role === 'user').map((m) => m.text));

  return (
    <div ref={rootRef} className="dosp-notch" data-open={open ? '' : undefined}>
      <span ref={trackRef} aria-hidden="true" className="dosp-notch__track" />
      <span aria-hidden="true" className="dosp-notch__flare" data-end="top" />
      <span aria-hidden="true" className="dosp-notch__flare" data-end="bottom" />
      <div className="dosp-notch__body">
        <NotchWindow
          id={windowId}
          open={open}
          name={<NotchName orb={ORB_OF[phase]} nameRef={nameRef} />}
          place={moduleName(pathname)}
          conversation={conversation}
          suggestions={notchSuggestions(replies, pathname, asked)}
          onAsk={(text) => {
            fieldRef.current?.focus({ preventScroll: true });
            send(text);
          }}
          onClose={close}
          fieldRef={fieldRef}
        />
        <button
          ref={tabRef}
          type="button"
          aria-label="Abrir el chat con Dosp"
          aria-describedby={hintId}
          aria-expanded={open}
          aria-controls={windowId}
          inert={open}
          {...drag.tabProps}
          onClick={() => {
            if (drag.claimClick()) setOpen(true);
          }}
          className="dosp-notch__tab"
        />
        <span id={hintId} hidden>
          Arrástralo, o usa las flechas arriba y abajo, para moverlo por la orilla.
        </span>
      </div>
    </div>
  );
}

/**
 * Dosp's notch, Dosp's way in from every page but the home, which is the conversation itself.
 * The conversation lives here, in the shell, so it carries on from page to page; on the home the
 * notch steps aside and keeps it.
 */
export function DospNotch({ replies }: { replies: AgentReply[] }) {
  const pathname = usePathname();
  const conversation = useAgentConversation(replies);
  if (pathname === '/' || pathname === '/asistente') return null;
  return <Notch pathname={pathname} replies={replies} conversation={conversation} />;
}
