'use client';

import { Fragment, useCallback, useRef, type CSSProperties } from 'react';
import { AgentOrb, type OrbPose, type OrbState } from '@/shared/ui/agent-orb';
import { GrainLens } from '@/shared/ui/grain-lens';
import type { LensPath } from '@/shared/ui/grain-reading';
import { restingBottom } from '@/shared/ui/grain-sphere';
import { Icon } from '@/shared/ui/icon';
import type { AgentPhase } from '../hooks/use-agent-conversation';
import type { AgentStep, ChatFile, ChatLink, ChatMessage } from '../model/conversation';
import { FileChip } from './file-chip';
import { DIP_WIDTH, FlatSign, pressOf, ROW_PITCH, ROWS, STEEL_Y } from './flat-sign';
import { StateSign } from './state-sign';

/** `**…**` marks the figures and names to read first: every odd part of the split. */
const EMPHASIS = /\*\*(.+?)\*\*/g;

/** The assistant's words. `**…**` marks the figures and names to read first. */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {text.split(EMPHASIS).map((part, index) =>
        index % 2 === 1 ? (
          <strong key={index} className="numeric font-semibold text-ink">
            {part}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}

type FlowPiece = { text: string; word?: number };

/** Splits each part of a reply into words and the spaces between them, numbering the words. */
function flowParts(text: string): { parts: FlowPiece[][]; words: number } {
  let words = 0;
  const parts = text.split(EMPHASIS).map((part) =>
    part
      .split(/(\s+)/)
      .filter(Boolean)
      .map((piece) => (/^\s+$/.test(piece) ? { text: piece } : { text: piece, word: words++ })),
  );
  return { parts, words };
}

/** Pace of a reply flowing in; a long reply speeds up so none takes much more than a second. */
function flowStep(words: number): string {
  return `${Math.min(24, Math.round(1000 / Math.max(words, 1)))}ms`;
}

/** A reply's words flowing in one after another, as if spoken; the bold parts stay bold. */
function FlowText({ parts }: { parts: FlowPiece[][] }) {
  return (
    <>
      {parts.map((pieces, index) => {
        const words = pieces.map(({ text, word }, at) =>
          word === undefined ? (
            text
          ) : (
            <span key={at} className="flow-word" style={{ '--w': word } as CSSProperties}>
              {text}
            </span>
          ),
        );
        return index % 2 === 1 ? (
          <strong key={index} className="numeric font-semibold text-ink">
            {words}
          </strong>
        ) : (
          <Fragment key={index}>{words}</Fragment>
        );
      })}
    </>
  );
}

export function MessageLink({ link }: { link: ChatLink }) {
  return (
    <a
      href={link.href}
      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-on-context underline-offset-4 transition-colors duration-200 hover:text-ink hover:underline"
    >
      {link.label}
      <Icon name="arrow-right" size={14} />
    </a>
  );
}

type AgentMessageProps = {
  text: string;
  link?: ChatLink;
  state?: OrbState;
};

/**
 * A reply. It takes over from the thinking stage: the avatar settles into the place the orb hopped
 * to, the words flow in and the link follows them.
 */
export function AgentMessage({ text, link, state = 'idle' }: AgentMessageProps) {
  const { parts, words } = flowParts(text);
  return (
    <article className="flex gap-3" style={{ '--flow-step': flowStep(words) } as CSSProperties}>
      <AgentOrb size={28} state={state} label="" className="dosp-seat mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="sr-only">Asistente:</p>
        <p className="text-[15px] leading-relaxed text-ink">
          <FlowText parts={parts} />
        </p>
        {link ? (
          <div className="flow-word mt-2.5" style={{ '--w': words + 4 } as CSSProperties}>
            <MessageLink link={link} />
          </div>
        ) : null}
      </div>
    </article>
  );
}

/** A question, with the files attached to it over it. */
export function UserMessage({ text, files = [] }: { text: string; files?: ChatFile[] }) {
  return (
    <article className="rise flex flex-col items-end gap-2">
      <p className="sr-only">Tú:</p>
      {files.length > 0 ? (
        <ul aria-label="Archivos adjuntos" className="flex max-w-[85%] flex-wrap justify-end gap-2">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`}>
              <FileChip file={file} />
            </li>
          ))}
        </ul>
      ) : null}
      <p className="max-w-[85%] rounded-[20px] rounded-br-md border border-line bg-raised px-4 py-2.5 text-[15px] leading-relaxed text-ink">
        {text}
      </p>
    </article>
  );
}

/** What Dosp is doing on the stage: thinking first, then each step of the answer. */
type Work = 'thinking' | AgentStep;

/** Each piece of work's sign round the orb, in English by the product owner's call. */
const SIGNS: Record<Work, string> = {
  thinking: 'THINKING',
  reading: 'READING',
  building: 'BUILDING',
};

/** What the live region says, in Spanish like the rest of the page. */
const SPOKEN: Record<Work, string> = {
  thinking: 'Dosp está pensando',
  reading: 'Dosp está leyendo los archivos',
  building: 'Dosp está construyendo',
};

/** The stage orb: its diameter and the halo that leaves room round it for its work. */
const STAGE_ORB = { size: 80, halo: 2.7 };

/** The stage orb's rest radius in CSS pixels (the ball fills 96% of its box). */
const UNIT = 0.48 * STAGE_ORB.size;

/** Where the ball's bottom rests while Dosp reads, in pixels below the middle of the stage. */
const READING_BOTTOM = restingBottom('reading', STAGE_ORB.size);

/**
 * Where the magnifier reads, in the orb's rest radii: along the flat sign's bottom row, from the
 * first letter to the last, sinking with the row where the resting ball presses it, so its glass
 * passes just under the ball. Its canvas reaches a little past the orb's halo for that room.
 */
const LENS: LensPath = {
  at: [0, -(STEEL_Y + ROW_PITCH + 1) / UNIT],
  sway: 68 / UNIT,
  size: 2,
  dip: {
    depth: (ROWS[2].weight * pressOf(READING_BOTTOM)) / UNIT,
    width: DIP_WIDTH / UNIT,
  },
};
const LENS_HALO = 3;

/**
 * Dosp's magnifier reading the READING sign: a grain lens laid over the stage in front of the
 * sign, and in its glass a copy of the sign, moving in step with it, shown larger. It drops away
 * with the sign.
 */
function ReadingLens({ leaving }: { leaving: boolean }) {
  return (
    <span className="dosp-lens" data-leaving={leaving ? '' : undefined}>
      <GrainLens size={STAGE_ORB.size} halo={LENS_HALO} path={LENS}>
        <span className="dosp-lens__view">
          <span className="dosp-lens__zoom">
            <FlatSign
              word={SIGNS.reading}
              rest={READING_BOTTOM}
              leaving={leaving}
              className="dosp-stage__next"
            />
          </span>
        </span>
      </GrainLens>
    </span>
  );
}

/** How far, in CSS pixels, the ball must move before the flat sign follows it again. */
const FOLLOW_STEP = 0.2;

/**
 * Follows the stage orb's ball for the flat sign, which sinks under it: whenever the ball has moved
 * by a step, its bottom, in pixels below the middle of the stage, goes to each flat sign on the
 * stage as `--orb-bottom`, the copy in the magnifier's glass too. The step spares the sign a
 * repaint on every frame while the ball barely floats.
 */
function useBallFollower() {
  const stage = useRef<HTMLDivElement>(null);
  const told = useRef(Number.NaN);
  const onPose = useCallback(({ y, radius }: OrbPose) => {
    const bottom = y + radius;
    if (Math.abs(bottom - told.current) < FOLLOW_STEP) return;
    told.current = bottom;
    stage.current?.querySelectorAll<HTMLElement>('.flat-sign').forEach((sign) => {
      sign.style.setProperty('--orb-bottom', bottom.toFixed(2));
    });
  }, []);
  return { stage, onPose };
}

/** Whether a turn has come to reading yet, and if so whether it has moved on from it. */
function readingIn(sequence: Work[], current: number): { leaving: boolean } | null {
  const at = sequence.indexOf('reading');
  return at > 0 && at <= current ? { leaving: at < current } : null;
}

type ThinkingStageProps = {
  /** Where the turn is; the stage shows while Dosp thinks, works through the steps and lands. */
  phase: AgentPhase;
  /** The steps the answer takes after thinking, in order. */
  steps: AgentStep[];
};

/**
 * Dosp at work, where its answer will appear: the orb pops up and rides its float inside a
 * brutalist sign turning round it that says what it is doing. The orb and the sign share one 3D
 * scene, so the ball hides the far side of the ring. After THINKING come the answer's steps: as
 * each starts, the last sign falls away and the next drops into place. Reading, the sign is flat,
 * on the wall behind the orb: the orb turns once, rises, then drops in front of the steel row and
 * sinks the sign into a well, which follows the ball frame by frame, and a magnifier reads it.
 * Building, a little brick wall and the tools that build it come out of the orb, and the halo
 * leaves room above the ball for them. On landing the signs go, the work goes and the orb hops to
 * the avatar's place, so the answer takes over from it. The rules live in globals.css.
 */
export function ThinkingStage({ phase, steps }: ThinkingStageProps) {
  const landing = phase === 'landing';
  const sequence: Work[] = ['thinking', ...steps];
  const current = landing ? sequence.length : Math.max(sequence.indexOf(phase as Work), 0);
  const now = sequence[Math.min(current, sequence.length - 1)]!;
  const reading = readingIn(sequence, current);
  const { stage, onPose } = useBallFollower();
  return (
    <div ref={stage} role="status" data-landing={landing ? '' : undefined} className="dosp-stage">
      <span className="sr-only">{SPOKEN[now]}</span>
      {reading ? (
        <FlatSign
          word={SIGNS.reading}
          rest={READING_BOTTOM}
          leaving={reading.leaving}
          className="dosp-stage__next"
        />
      ) : null}
      <span className="dosp-stage__scene">
        <AgentOrb
          {...STAGE_ORB}
          state={landing ? 'speaking' : now}
          label=""
          onPose={onPose}
          className="dosp-stage__orb"
        />
        {sequence
          .slice(0, current + 1)
          .map((work, index) =>
            work === 'reading' ? null : (
              <StateSign
                key={work}
                word={SIGNS[work]}
                leaving={index < current}
                className={index > 0 ? 'dosp-stage__next' : undefined}
              />
            ),
          )}
      </span>
      {reading ? <ReadingLens leaving={reading.leaving} /> : null}
    </div>
  );
}

type ChatTurnsProps = {
  messages: ChatMessage[];
  /** Where the turn is: the last answer speaks while `speaking`. */
  phase: AgentPhase;
  /** The steps the answer being worked on takes after thinking. */
  steps: AgentStep[];
  /** While Dosp works on a question, its stage follows the turns so far. */
  busy: boolean;
};

/**
 * The conversation so far, each question and answer in turn, then Dosp at work on the next one:
 * the home's and the notch's window alike.
 */
export function ChatTurns({ messages, phase, steps, busy }: ChatTurnsProps) {
  return (
    <>
      {messages.map((message, index) =>
        message.role === 'user' ? (
          <UserMessage key={message.id} text={message.text} files={message.files} />
        ) : (
          <Fragment key={message.id}>
            {message.result ?? (
              <AgentMessage
                key={message.id}
                text={message.text}
                link={message.link}
                state={phase === 'speaking' && index === messages.length - 1 ? 'speaking' : 'idle'}
              />
            )}
          </Fragment>
        ),
      )}
      {busy ? <ThinkingStage phase={phase} steps={steps} /> : null}
    </>
  );
}
