'use client';

import { Session } from '../hooks/session';
import {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { cn } from '@/shared/lib/cn';
import { Icon } from '@/shared/ui/icon';
import { useDictation } from '@/shared/ui/use-dictation';
import type { ChatFile } from '../model/conversation';
import { ComposerGrain, type GrainRelease } from './composer-grain';
import { FileChip } from './file-chip';
import { GrainHorizon, type HorizonHandle } from './grain-horizon';

/** What the field asks for, and what it says while it listens. */
const HINT = 'Pregunta sobre la obra…';
const HEARING = 'Te escucho…';

/**
 * The grain horizon's place: a low band, 128px, along the foot of the screen, right of the desktop
 * rail. On small screens it stands on the tab bar instead (69px: 56px tabs, 12px padding and the
 * 1px border, plus the safe area), which would hide the ground the site stands on.
 */
const HORIZON_PLACE =
  'fixed inset-x-0 bottom-[calc(4.3125rem+env(safe-area-inset-bottom))] h-32 lg:bottom-0 lg:left-[88px]';

/** A toolbar button: a bare glyph in a round target that a faint fill comes under on hover. */
const TOOL =
  'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-[background-color,color,box-shadow] duration-200 hover:bg-[color-mix(in_oklab,var(--ink)_8%,transparent)] hover:text-ink';

function keyOf(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function toChatFile(file: File): ChatFile {
  return { name: file.name, kind: file.type.startsWith('image/') ? 'image' : 'file' };
}

/** Files attached to the question being written; a file already attached is not added twice. */
function useAttachments() {
  const [files, setFiles] = useState<File[]>([]);
  const add = (list: FileList | null) => {
    // Read now: the input is emptied right after, and its list with it.
    const picked = [...(list ?? [])];
    setFiles((current) => {
      const known = new Set(current.map(keyOf));
      return [...current, ...picked.filter((file) => !known.has(keyOf(file)))];
    });
  };
  const remove = (file: File) => setFiles((current) => current.filter((other) => other !== file));
  return { files, add, remove, clear: () => setFiles([]) };
}

/** The attach button and the file picker it opens; the picker itself stays out of sight. */
function AttachButton({ onFiles }: { onFiles: (files: FileList | null) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          onFiles(event.target.files);
          event.target.value = '';
        }}
      />
      <button
        type="button"
        aria-label="Adjuntar archivos"
        onClick={() => inputRef.current?.click()}
        className={TOOL}
      >
        <Icon name="attach" size={20} />
      </button>
    </>
  );
}

function AttachedFiles({ files, onRemove }: { files: File[]; onRemove: (file: File) => void }) {
  return (
    <ul
      aria-label="Archivos adjuntos"
      className="relative flex gap-2 overflow-x-auto px-3 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {files.map((file) => (
        <li key={keyOf(file)} className="rise shrink-0">
          <FileChip file={toChatFile(file)} onRemove={() => onRemove(file)} />
        </li>
      ))}
    </ul>
  );
}

type ToolsProps = {
  /** The toolbar's free middle, where the grain draws the voice and a dictation problem shows. */
  waveRef: Ref<HTMLDivElement>;
  onFiles: (files: FileList | null) => void;
  dictation: { supported: boolean; listening: boolean; problem: string | null; toggle: () => void };
  canSend: boolean;
};

/**
 * Under the field, as in a chat composer: attach on the left; on the right dictation, where the
 * browser can dictate, and send, the only filled control, in the agent colour.
 */
function ComposerTools({ waveRef, onFiles, dictation, canSend }: ToolsProps) {
  return (
    <div className="relative flex items-center gap-1 px-2 pt-1 pb-2">
      {useContext(Session)?.attachments !== false && <AttachButton onFiles={onFiles} />}
      <div ref={waveRef} className="flex h-9 min-w-0 flex-1 items-center px-2">
        {/* Polite, like a status, but the page's status is Dosp's stage. */}
        <p aria-live="polite" className="truncate text-xs text-muted">
          {dictation.problem ??
            (dictation.listening ? (
              <span className="sr-only">Dictando. Pulsa Dictar otra vez para terminar.</span>
            ) : null)}
        </p>
      </div>
      {dictation.supported ? (
        <button
          type="button"
          aria-label="Dictar"
          aria-pressed={dictation.listening}
          onClick={dictation.toggle}
          className={cn(
            TOOL,
            'aria-pressed:bg-[color-mix(in_oklab,var(--ink)_10%,transparent)] aria-pressed:text-ink aria-pressed:shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--ink)_20%,transparent)]',
          )}
        >
          <Icon name="mic" size={20} />
        </button>
      ) : null}
      <button
        type="submit"
        aria-label="Enviar pregunta"
        disabled={!canSend}
        className="ml-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-agent text-on-agent transition-[background-color,color,transform] duration-200 hover:-translate-y-px active:translate-y-px disabled:translate-y-0 disabled:bg-[color-mix(in_oklab,var(--ink)_8%,transparent)] disabled:text-muted"
      >
        <Icon name="send" size={18} />
      </button>
    </div>
  );
}

type ComposerProps = {
  bounded?: boolean;
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: (prompt: string, files: ChatFile[]) => void;
  /** While Dosp works on a question the field keeps its draft but does not send it. */
  busy: boolean;
  /** Fades the replies that scroll under the docked composer; off while nothing has been said. */
  fade: boolean;
  /** For the conversation to stir the grain horizon under the field. */
  horizonRef: Ref<HorizonHandle>;
  /** Told when dictation starts and ends, for the orb to listen. */
  onListenChange?: (listening: boolean) => void;
  /** Shown under the composer, such as the opening suggestions. */
  children?: ReactNode;
};

/**
 * Where the user asks: a box of the rail's graphite with the question on top and its tools under
 * it, and Dosp's grain inside (ComposerGrain): the placeholder in grain, a sent question rising as
 * grain, the voice while dictating. With it comes the horizon of grain at the foot of the screen.
 */
export function Composer({
  draft,
  onDraftChange,
  onSend,
  busy,
  fade,
  horizonRef,
  bounded,
  onListenChange,
  children,
}: ComposerProps) {
  const fieldId = useId();
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const waveRef = useRef<HTMLDivElement>(null);
  const grainRef = useRef<GrainRelease>(null);
  const { files, add, remove, clear } = useAttachments();
  const dictation = useDictation(onDraftChange);
  const canSend = draft.trim().length > 0 && !busy;

  useEffect(() => {
    onListenChange?.(dictation.listening);
  }, [dictation.listening, onListenChange]);

  function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!canSend) return;
    dictation.abort();
    // The words turn to grain where they stand, before the field lets them go.
    grainRef.current?.release();
    onSend(
      draft,
      files.map((file) => ({ ...toChatFile(file), source: file })),
    );
    onDraftChange('');
    clear();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  // Typing takes over from the voice.
  function type(value: string) {
    dictation.abort();
    onDraftChange(value);
  }

  // Taking a file off leaves the keyboard in the field, not lost with the button.
  function detach(file: File) {
    remove(file);
    fieldRef.current?.focus();
  }

  // A press anywhere on the box that is not a control writes in the field, as in a chat composer.
  function pressBox(event: MouseEvent<HTMLFormElement>) {
    const target = event.target as Element;
    if (target.closest('button, input, textarea, a')) return;
    event.preventDefault();
    fieldRef.current?.focus();
  }

  const hint = dictation.listening ? HEARING : HINT;
  const toggle = () => (dictation.listening ? dictation.stop() : dictation.start(draft));

  return (
    // Its parts rise in, not the wrapper: a moved element would hold the horizon's fixed box.
    <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 mt-10 lg:bottom-6">
      {fade ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-10 -bottom-6 -z-10 bg-gradient-to-t from-canvas from-60% to-transparent"
        />
      ) : null}
      <form
        onSubmit={submit}
        onMouseDown={pressBox}
        className="composer rise relative flex flex-col rounded-overlay [--rise:3]"
      >
        <ComposerGrain
          ref={grainRef}
          field={fieldRef}
          wave={waveRef}
          empty={!bounded && draft.length === 0}
          hint={hint}
          voice={dictation.listening ? dictation.level : null}
        />
        {files.length > 0 ? <AttachedFiles files={files} onRemove={detach} /> : null}
        <label htmlFor={fieldId} className="sr-only">
          Pregunta al asistente
        </label>
        <textarea
          ref={fieldRef}
          id={fieldId}
          value={draft}
          onChange={(event) => type(event.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          maxLength={320}
          placeholder={hint}
          className={cn(
            'relative block max-h-48 min-h-[3.25rem] w-full resize-none bg-transparent px-4 pb-1 text-base leading-relaxed text-ink outline-none [field-sizing:content] sm:text-[15px]',
            files.length > 0 ? 'pt-2.5' : 'pt-3.5',
          )}
        />
        <ComposerTools
          waveRef={waveRef}
          onFiles={add}
          dictation={{ ...dictation, toggle }}
          canSend={canSend}
        />
      </form>
      {children}
      <Horizon bounded={bounded} fade={fade} horizonRef={horizonRef} />
    </div>
  );
}
function Horizon({
  bounded,
  fade,
  horizonRef,
}: Pick<ComposerProps, 'bounded' | 'fade' | 'horizonRef'>) {
  if (bounded && fade) return null;
  return (
    <GrainHorizon
      ref={horizonRef}
      className={
        bounded
          ? 'dosp-skyline'
          : cn(HORIZON_PLACE, 'transition-opacity duration-700', fade && 'opacity-50')
      }
    />
  );
}
