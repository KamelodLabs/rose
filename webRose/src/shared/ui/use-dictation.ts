'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

/**
 * Dictation in the composer, with the browser's own speech recognition (Web Speech API): Chrome
 * and Edge send the audio to their vendor's service, Safari may recognise it on the device. Nothing
 * reaches apiRose. While it listens, a meter on the microphone (Web Audio, on the device) says how
 * loud the voice is, for the composer's grain to draw.
 */

type RecognitionResultEvent = { results: SpeechRecognitionResultList };
type RecognitionErrorEvent = { error: string };

/** The part of `SpeechRecognition` the composer uses; TypeScript's DOM types do not declare it. */
export type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type RecognitionClass = new () => Recognition;

/** The dictation language: the product's Spanish, as spoken in Mexico. */
const DICTATION_LANG = 'es-MX';

function recognitionClass(): RecognitionClass | null {
  if (typeof window === 'undefined') return null;
  const speech = window as unknown as {
    SpeechRecognition?: RecognitionClass;
    webkitSpeechRecognition?: RecognitionClass;
  };
  return speech.SpeechRecognition ?? speech.webkitSpeechRecognition ?? null;
}

const noChanges = () => () => {};

/** What stopped the dictation, in the user's words; anything else reads as the last line. */
const PROBLEMS: Record<string, string> = {
  'not-allowed': 'Permite el micrófono para dictar.',
  'service-not-allowed': 'Este navegador no permite dictar aquí.',
  'audio-capture': 'No encontré un micrófono.',
  network: 'El dictado necesita conexión a internet.',
  'no-speech': 'No te escuché. Intenta de nuevo.',
};
const STOPPED = 'El dictado se detuvo.';

/** Everything heard so far, final and interim, as one line. */
export function transcript(results: SpeechRecognitionResultList): string {
  let text = '';
  for (let i = 0; i < results.length; i += 1) text += results[i]?.[0]?.transcript ?? '';
  return text.replace(/\s+/g, ' ').trim();
}

/** How loud a frame of samples is, 0 (about -55 dBFS or quieter) to 1 (about -10 dBFS). */
export function loudness(samples: Float32Array): number {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  return Math.min(1, Math.max(0, (20 * Math.log10(rms + 1e-6) + 55) / 45));
}

type Meter = { level: () => number; stop: () => void };

/** A meter on the microphone, or null where the browser has none or the user says no. */
async function openMeter(): Promise<Meter | null> {
  if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === 'undefined') return null;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const audio = new AudioContext();
    // Still within the press that started the dictation, so the browser lets the context run.
    void audio.resume();
    const analyser = audio.createAnalyser();
    analyser.fftSize = 1024;
    audio.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let level = 0;
    return {
      // It rises with the voice at once and falls back slowly, as a meter's needle does.
      level() {
        analyser.getFloatTimeDomainData(samples);
        const now = loudness(samples);
        level = now > level ? 0.6 * now + 0.4 * level : 0.12 * now + 0.88 * level;
        return level;
      },
      stop() {
        stream.getTracks().forEach((track) => track.stop());
        void audio.close();
      },
    };
  } catch {
    return null;
  }
}

type Session = {
  recognition: Recognition;
  meter: Meter | null;
  /** When words were last heard, for the level where the microphone cannot be metered. */
  heardAt: number;
  /** Set once stopped: the last words may still come in, the microphone is let go. */
  stopping: boolean;
  release?: ReturnType<typeof setTimeout>;
};

type SessionEvents = {
  write: (text: string) => void;
  fail: (problem: string) => void;
  end: () => void;
};

/** A recognition session that writes `before` and then what it hears, as it hears it. */
function openSession(Speech: RecognitionClass, before: string, events: SessionEvents): Session {
  const recognition = new Speech();
  const session: Session = { recognition, meter: null, heardAt: -Infinity, stopping: false };
  recognition.lang = DICTATION_LANG;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.onresult = ({ results }) => {
    session.heardAt = performance.now();
    events.write(before + transcript(results));
  };
  recognition.onerror = ({ error }) => {
    if (error !== 'aborted') events.fail(PROBLEMS[error] ?? STOPPED);
  };
  recognition.onend = events.end;
  return session;
}

/** Silences a session: no more words or news from it, and the microphone let go. */
function silence(session: Session): void {
  session.recognition.onresult = null;
  session.recognition.onerror = null;
  session.recognition.onend = null;
  clearTimeout(session.release);
  session.meter?.stop();
  session.meter = null;
}

/** How long a stopped session may take to let its last words in before it is let go anyway. */
const STOP_GRACE_MS = 2000;

/**
 * Dictates into the composer: `start(draft)` listens and hands `onText` the draft followed by what
 * it hears, as it hears it; `stop()` ends the listening at once and lets the last words in;
 * `abort()` ends it all at once. `level()` says how loud the voice is, 0 to 1: the meter's
 * reading, or, where the microphone cannot be metered, a bump each time words are heard.
 * `supported` is false until the page knows the browser can dictate, so the server and the first
 * render agree.
 */
export function useDictation(onText: (text: string) => void) {
  const supported = useSyncExternalStore(
    noChanges,
    () => recognitionClass() !== null,
    () => false,
  );
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const session = useRef<Session | null>(null);
  const write = useRef(onText);

  useEffect(() => {
    write.current = onText;
  });

  const abort = useCallback(() => {
    const current = session.current;
    session.current = null;
    setListening(false);
    if (!current) return;
    silence(current);
    current.recognition.abort();
  }, []);

  const start = useCallback(
    (draft: string) => {
      const Speech = recognitionClass();
      if (!Speech) return;
      // A session still letting its last words in gives way to the new one.
      abort();
      const current = openSession(Speech, draft.trim() ? `${draft.trimEnd()} ` : '', {
        write: (text) => write.current(text),
        fail: setProblem,
        end: () => {
          if (session.current === current) abort();
        },
      });
      session.current = current;
      setProblem(null);
      setListening(true);
      try {
        current.recognition.start();
      } catch {
        setProblem(STOPPED);
        abort();
        return;
      }
      void openMeter().then((meter) => {
        if (session.current === current && !current.stopping) current.meter = meter;
        else meter?.stop();
      });
    },
    [abort],
  );

  const stop = useCallback(() => {
    const current = session.current;
    if (!current || current.stopping) return;
    current.stopping = true;
    current.recognition.stop();
    current.meter?.stop();
    current.meter = null;
    setListening(false);
    // Some engines never say they have ended.
    current.release = setTimeout(() => {
      if (session.current === current) abort();
    }, STOP_GRACE_MS);
  }, [abort]);

  const level = useCallback(() => {
    const current = session.current;
    if (current?.meter) return current.meter.level();
    const since = performance.now() - (current?.heardAt ?? -Infinity);
    return 0.45 * Math.exp(-since / 260);
  }, []);

  // Leaving the page ends the dictation and lets go of the microphone.
  useEffect(() => abort, [abort]);

  return { supported, listening, problem, start, stop, abort, level };
}
