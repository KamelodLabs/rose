import { useCallback, useState, useEffect, useRef } from 'react';
import { AppState, Pressable } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { Button } from './button';
import { AppText } from './text';
import { Input } from './input';
import { Sheet } from './picker';
import { Icon } from './icon';
import { recordLocal } from './local-dictation';

type Props = { value: string; limit: number; onChange: (value: string) => void; tint?: string };
type Stage = 'ready' | 'starting' | 'listening' | 'processing' | 'review';
export type Session = { cancel: () => void; stop: () => void };
type PermissionRequest = () => Promise<{ granted: boolean }>;
export type Listener = {
  authorize: (request: PermissionRequest) => Promise<boolean>;
  result: (text: string) => void;
  error: (text: string) => void;
  partial: (text: string) => void;
};
type Speech = typeof ExpoSpeechRecognitionModule;
const speech = requireOptionalNativeModule<Speech>('ExpoSpeechRecognition');
const unclear = 'No se distinguieron palabras. Vuelve a intentar o escribe la nota.';

async function recognize(
  engine: Speech,
  listener: Listener,
  signal: AbortSignal,
): Promise<Session> {
  const granted = await listener.authorize(() => engine.requestPermissionsAsync());
  if (!granted) throw Error('Permite el micrófono y el reconocimiento de voz para dictar.');
  if (!engine.isRecognitionAvailable() || !engine.supportsOnDeviceRecognition())
    throw Error(
      'Instala el reconocimiento de voz en español sin conexión en los ajustes del dispositivo.',
    );
  if (signal.aborted) throw Error();
  let phrase = '';
  const subs = [
    engine.addListener('result', (e) => {
      phrase = e.results[0]?.transcript ?? '';
      listener.partial(phrase);
      if (e.isFinal) listener.result(phrase);
    }),
    engine.addListener('end', () => listener.result(phrase)),
    engine.addListener('error', () =>
      listener.error('No se pudo reconocer la voz. Comprueba el idioma español sin conexión.'),
    ),
  ];
  function cancel() {
    subs.forEach((s) => s.remove());
    engine.abort();
  }
  signal.addEventListener('abort', cancel, { once: true });
  engine.start({
    lang: 'es-MX',
    requiresOnDeviceRecognition: true,
    interimResults: true,
    continuous: false,
  });
  return { stop: () => engine.stop(), cancel: () => signal.removeEventListener('abort', cancel) };
}

function foreground() {
  return AppState.currentState === 'active';
}

// Android temporarily backgrounds Expo Go while the system permission sheet is open.
async function authorize(
  request: PermissionRequest,
  controller: AbortController,
  dialog: { current: AbortController | null },
) {
  if (controller.signal.aborted || !foreground()) throw Error('Dictado interrumpido.');
  dialog.current = controller;
  try {
    const { granted } = await request();
    if (!granted) return false;
    // The permission result can arrive just before the activity resumes.
    for (let i = 0; i < 20 && !foreground() && !controller.signal.aborted; i++)
      await new Promise((resolve) => setTimeout(resolve, 50));
    if (controller.signal.aborted || !foreground()) throw Error('Dictado interrumpido.');
    return true;
  } finally {
    if (dialog.current === controller) dialog.current = null;
  }
}
function useListener() {
  const dialog = useRef<AbortController | null>(null);
  const [stage, phase] = useState<Stage>('ready');
  const [text, write] = useState('');
  const [error, fail] = useState('');
  const job = useRef<AbortController | null>(null);
  const previous = useRef('');
  const active = useRef<Session | null>(null);
  const cancel = useCallback(() => {
    job.current?.abort();
    job.current = null;
    active.current?.cancel();
    active.current = null;
  }, []);
  const recover = useCallback(
    (message: string) => {
      cancel();
      write(previous.current);
      phase(previous.current ? 'review' : 'ready');
      fail(message);
    },
    [cancel],
  );
  function stop() {
    if (!active.current) return;
    phase('processing');
    active.current.stop();
  }
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' && job.current && job.current !== dialog.current) {
        recover('Dictado interrumpido.');
      }
    });
    return () => {
      sub.remove();
      cancel();
    };
  }, [cancel, recover]);
  useEffect(() => {
    if (stage === 'starting' || stage === 'listening' || stage === 'processing') {
      const current = job.current;
      const id = setTimeout(() => {
        if (!current || current !== job.current) return;
        if (stage === 'listening') stop();
        else
          recover(
            stage === 'starting'
              ? 'El dictado no inició a tiempo. Vuelve a intentarlo o escribe la nota.'
              : 'La transcripción tardó demasiado.',
          );
      }, 30000);
      return () => clearTimeout(id);
    }
  }, [stage, recover]);
  async function start() {
    if (job.current) return;
    const controller = new AbortController();
    job.current = controller;
    previous.current = text;
    phase('starting');
    write('');
    fail('');
    function finish(result: string, problem = '') {
      if (controller.signal.aborted) return;
      if (!result.trim()) return recover(problem || unclear);
      cancel();
      write(result.trim());
      phase('review');
    }
    const listener: Listener = {
      authorize: (request) => authorize(request, controller, dialog),
      result: (s) => finish(s),
      partial: (s) => {
        if (!controller.signal.aborted) write(s);
      },
      error: (e) => finish('', e),
    };
    try {
      const session = await (speech
        ? recognize(speech, listener, controller.signal)
        : recordLocal(listener, controller.signal));
      if (controller.signal.aborted) {
        session.cancel();
        return;
      }
      active.current = session;
      phase('listening');
    } catch (e) {
      finish('', e instanceof Error ? e.message : 'No se pudo iniciar el dictado.');
    }
  }
  return { stage, text, write, error, start, stop };
}

function hint(listening: boolean) {
  if (listening) return 'Escuchando · hasta 30 segundos';
  return speech
    ? 'Reconocimiento en este dispositivo.'
    : 'Audio de hasta 30 segundos. Se procesa en el equipo local vinculado, sin servicios externos.';
}
function VoicePanel({ value, limit, onChange }: Props) {
  const { stage, text, write, error, start, stop } = useListener();
  const combined = [value.trimEnd(), text.trim()].filter(Boolean).join(' ');
  const invalid = !text.trim() || combined.length > limit;
  const review = stage === 'review';
  const listening = stage === 'listening';
  const labels = {
    ready: 'Iniciar dictado',
    starting: 'Preparando…',
    listening: 'Detener dictado',
    processing: 'Transcribiendo…',
    review: 'Volver a dictar',
  };
  return (
    <>
      <AppText accessibilityLiveRegion="polite" tone="muted">
        {hint(listening)}
      </AppText>
      {review ? (
        <Input
          label="Revisar dictado"
          value={text}
          onChangeText={write}
          multiline
          maxLength={limit}
        />
      ) : (
        !!text && <AppText>{text}</AppText>
      )}
      {!!error && (
        <AppText accessibilityRole="alert" tone="danger">
          {error}
        </AppText>
      )}
      {combined.length > limit && (
        <AppText tone="danger">Acorta el dictado en {combined.length - limit} caracteres.</AppText>
      )}
      {review && (
        <Button label="Insertar texto" disabled={invalid} onPress={() => onChange(combined)} />
      )}
      <Button
        label={labels[stage]}
        variant={review ? 'quiet' : 'primary'}
        icon="mic"
        disabled={stage === 'starting' || stage === 'processing'}
        onPress={listening ? stop : () => void start()}
      />
    </>
  );
}

export function Dictate(props: Props) {
  const [visible, show] = useState(false);
  return (
    <>
      {props.tint ? (
        <Pressable
          accessibilityLabel="Dictar consulta"
          accessibilityRole="button"
          onPress={() => show(true)}
          style={{ padding: 12 }}
        >
          <Icon name="mic" color={props.tint} />
        </Pressable>
      ) : (
        <Button label="Dictar nota" variant="quiet" icon="mic" onPress={() => show(true)} />
      )}
      {visible && (
        <Sheet
          closeLabel="Cancelar"
          title={props.tint ? 'Dictar consulta' : 'Dictar nota'}
          close={() => show(false)}
        >
          <VoicePanel
            {...props}
            onChange={(s) => {
              props.onChange(s);
              show(false);
            }}
          />
        </Sheet>
      )}
    </>
  );
}
