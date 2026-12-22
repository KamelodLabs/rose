import { AudioModule, RecordingPresets, setAudioModeAsync } from 'expo-audio';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';
import type { Listener, Session } from './dictate';

function createRecorder(native: typeof AudioModule) {
  const preset = RecordingPresets.HIGH_QUALITY;
  const options = Platform.OS === 'ios' ? preset.ios : preset.android;
  return new native.AudioRecorder({ ...preset, ...options });
}

async function paired(signal: AbortSignal) {
  const origin = process.env.EXPO_PUBLIC_DUSPINE_ORIGIN;
  if (!__DEV__ || !origin || !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin))
    throw Error('Abre la aplicación nativa o conecta Expo Go al espacio de trabajo.');
  const url = origin + '/dev-sync?voice=es';
  const headers = { 'x-duspine': 'continuity-v1' };
  const result = await fetch(url, { headers, signal });
  if (!result.ok || result.headers.get('x-duspine') !== 'continuity-v1')
    throw Error('El dictado local no está disponible.');
  return { url, headers };
}

export async function recordLocal(listener: Listener, signal: AbortSignal): Promise<Session> {
  const { url, headers } = await paired(signal).catch(() => {
    throw Error('No se pudo conectar al dictado local. Puedes escribir la nota.');
  });
  const granted = await listener.authorize(() => AudioModule.requestRecordingPermissionsAsync());
  if (!granted) throw Error('Permite el micrófono para dictar.');
  if (signal.aborted) throw Error();
  const recorder = createRecorder(AudioModule);
  let closing = false;
  async function finish(send: boolean) {
    if (closing) return;
    closing = true;
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) return listener.error('No se recibió el audio.');
      const file = new File(uri);
      try {
        if (!send || signal.aborted) return;
        const response = await fetch(url, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'audio/mp4' },
          body: await file.arrayBuffer(),
          signal,
        });
        if (!response.ok || response.headers.get('x-duspine') !== 'continuity-v1')
          throw Error('Unavailable');
        const { text } = await response.json();
        listener.result(text);
      } finally {
        if (file.exists) file.delete();
      }
    } catch {
      listener.error('No se pudo transcribir. Comprueba la conexión con el equipo local.');
    } finally {
      recorder.release();
      await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    }
  }
  try {
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync(RecordingPresets.HIGH_QUALITY);
    if (signal.aborted) throw Error();
    recorder.record();
  } catch {
    void finish(false);
    throw Error('No se pudo iniciar el micrófono.');
  }
  return { stop: () => void finish(true), cancel: () => void finish(false) };
}
