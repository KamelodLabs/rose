import { useCallback, useState, useEffect, useRef } from 'react';
import { useDictation } from '@/shared/ui/use-dictation';
import { Button } from '@/shared/ui/button';
import { available, dictate } from './local-voice';
type Props = { note: string; change: (value: string) => void };
function message(error: unknown) {
  if (error instanceof DOMException)
    return 'No se pudo usar el micrófono. Revisa los permisos o escribe la nota.';
  if (error instanceof Error && !(error instanceof TypeError)) return error.message;
  return 'No se pudo conectar con el equipo. Puedes escribir la nota.';
}
type Phase = 'ready' | 'opening' | 'record' | 'wait' | 'review';
function useInterruption(phase: Phase, interrupt: (message: string) => void) {
  useEffect(() => {
    if (phase === 'ready' || phase === 'review') return;
    const hide = () => {
      if (document.hidden) interrupt('Se interrumpió el dictado al salir de la pestaña.');
    };
    document.addEventListener('visibilitychange', hide);
    const timer =
      phase === 'record'
        ? undefined
        : setTimeout(
            () =>
              interrupt(
                phase === 'opening'
                  ? 'No se pudo iniciar el micrófono a tiempo.'
                  : 'La transcripción tardó demasiado.',
              ),
            30000,
          );
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [phase, interrupt]);
}
function useVoiceDraft() {
  const box = useRef<HTMLDialogElement>(null);
  const controller = useRef<AbortController | null>(null);
  const stop = useRef<() => void>(() => {});
  const [local, setLocal] = useState<boolean>();
  const [draft, edit] = useState('');
  const [previous, remember] = useState('');
  const [error, fail] = useState('');
  const [phase, set] = useState<Phase>('ready');
  const browser = useDictation(edit);
  const abort = browser.abort;
  useEffect(() => {
    const check = new AbortController();
    void available(check.signal).then((result) => {
      if (!check.signal.aborted) setLocal(result);
    });
    return () => {
      check.abort();
      controller.current?.abort();
    };
  }, []);
  const interrupt = useCallback(
    (problem: string, fallback = previous) => {
      controller.current?.abort();
      abort();
      fail(problem);
      edit(fallback);
      set(fallback ? 'review' : 'ready');
    },
    [abort, previous],
  );
  useInterruption(browser.listening ? 'record' : phase, interrupt);
  function reset() {
    controller.current?.abort();
    abort();
    remember('');
    edit('');
    fail('');
    set('ready');
  }
  async function start() {
    reset();
    remember(draft);
    if (!local) {
      browser.start('');
      set('review');
      return;
    }
    const run = new AbortController();
    controller.current = run;
    set('opening');
    try {
      const words = await dictate(
        run.signal,
        (end) => {
          stop.current = end;
          set('record');
        },
        () => set('wait'),
      );
      if (!run.signal.aborted) {
        edit(words);
        set('review');
      }
    } catch (error) {
      if (!run.signal.aborted) {
        interrupt(message(error), draft);
      }
    }
  }
  function restore() {
    abort();
    edit(previous);
    remember('');
    fail('');
  }
  return {
    box,
    local,
    browser,
    phase,
    start,
    reset,
    draft,
    edit,
    error,
    stop,
    restore,
    canRestore: !!previous && draft !== previous,
  };
}
function status({ phase, error, browser }: ReturnType<typeof useVoiceDraft>) {
  return (
    error ||
    browser.problem ||
    {
      opening: 'Esperando permiso…',
      record: 'Escuchando…',
      wait: 'Transcribiendo…',
      ready: '',
      review: browser.listening ? 'Escuchando…' : '',
    }[phase]
  );
}
function enabled({ local, browser }: ReturnType<typeof useVoiceDraft>) {
  return local === true || (local === false && browser.supported);
}
function ReviewActions({
  session,
  note,
  change,
}: Props & { session: ReturnType<typeof useVoiceDraft> }) {
  const { box, browser, phase, start, draft } = session;
  if (phase !== 'review' || browser.listening) return null;
  return (
    <>
      <Button
        type="button"
        disabled={!draft.trim()}
        onClick={() => {
          change([note.trimEnd(), draft.trim()].filter(Boolean).join(' '));
          box.current?.close();
        }}
      >
        Añadir a la nota
      </Button>
      {session.canRestore && (
        <Button type="button" variant="secondary" onClick={session.restore}>
          Recuperar texto anterior
        </Button>
      )}
      <Button type="button" variant="secondary" onClick={start}>
        Repetir
      </Button>
    </>
  );
}

export function VoiceNote({ note, change }: Props) {
  const session = useVoiceDraft();
  const { box, local, browser, phase, start, reset, draft, edit, stop } = session;
  if (!enabled(session)) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
      <Button type="button" variant="secondary" size="sm" onClick={() => box.current?.showModal()}>
        Dictar nota
      </Button>
      {local ? 'Dictado local' : 'Dictado del navegador'}

      <dialog
        ref={box}
        aria-label="Dictar nota"
        onClose={reset}
        onCancel={reset}
        className="fixed inset-0 m-auto w-[min(28rem,94vw)] rounded-2xl border border-line bg-canvas p-5 text-ink shadow-lg backdrop:bg-black/30"
      >
        <div className="grid gap-4">
          <h2 className="text-lg font-semibold">Dictar nota</h2>
          <p className="text-muted">
            {local
              ? 'El audio se procesa en este equipo. Hasta 30 segundos.'
              : 'El navegador puede procesar la voz en línea.'}{' '}
            Revisa el texto antes de añadirlo.
          </p>
          <p role="status">{status(session)}</p>
          {phase === 'review' && (
            <label className="grid gap-2">
              Texto dictado
              <textarea
                className="min-h-28 rounded-control border border-line p-3 text-base"
                readOnly={browser.listening}
                value={draft}
                onChange={(e) => {
                  browser.abort();
                  edit(e.target.value);
                }}
                onKeyDown={(e) => e.stopPropagation()}
              />
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            {phase === 'ready' && (
              <Button type="button" onClick={start}>
                Empezar a dictar
              </Button>
            )}
            {(phase === 'record' || browser.listening) && (
              <Button type="button" onClick={() => (local ? stop.current() : browser.stop())}>
                Detener dictado
              </Button>
            )}
            <ReviewActions session={session} note={note} change={change} />
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                reset();
                box.current?.close();
              }}
            >
              Cancelar
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
