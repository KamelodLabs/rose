const endpoint = '/dev-sync?voice=es';
const headers = { 'x-duspine': 'continuity-v1' };
const mimeType = 'audio/mp4';
export async function available(signal: AbortSignal) {
  if (
    process.env.NODE_ENV === 'production' ||
    location.hostname !== '127.0.0.1' ||
    typeof MediaRecorder === 'undefined' ||
    !MediaRecorder.isTypeSupported(mimeType) ||
    !navigator.mediaDevices?.getUserMedia
  )
    return false;
  try {
    const response = await fetch(endpoint, { headers, signal });
    return response.status === 204 && response.headers.get('x-duspine') === headers['x-duspine'];
  } catch {
    return false;
  }
}
async function recognize(audio: Blob, signal: AbortSignal) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': mimeType },
    body: audio,
    signal,
  });
  if (!response.ok || response.headers.get('x-duspine') !== headers['x-duspine'])
    throw Error('No se pudo transcribir. Inténtalo de nuevo.');
  const result: unknown = await response.json();
  if (
    !result ||
    typeof result !== 'object' ||
    !('text' in result) ||
    typeof result.text !== 'string' ||
    !result.text.trim()
  )
    throw Error('No se distinguieron palabras. Vuelve a dictar o escribe la nota.');
  return result.text.trim();
}
function capture(stream: MediaStream, signal: AbortSignal, ready: (end: () => void) => void) {
  return new Promise<Blob>((resolve, reject) => {
    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 96000 });
    const parts: Blob[] = [];
    const stop = () => {
      if (recorder.state !== 'inactive') recorder.stop();
    };
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.onerror = () => reject(Error('La grabación se interrumpió.'));
    recorder.start();
    const timer = setTimeout(stop, 30000);
    recorder.onstop = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
      resolve(new Blob(parts, { type: mimeType }));
    };
    signal.addEventListener('abort', stop, { once: true });
    ready(stop);
  });
}
export async function dictate(
  signal: AbortSignal,
  ready: (end: () => void) => void,
  processing: () => void,
) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  let audio: Blob;
  try {
    signal.throwIfAborted();
    audio = await capture(stream, signal, ready);
  } finally {
    stream.getTracks().forEach((t) => t.stop());
  }
  signal.throwIfAborted();
  processing();
  return recognize(audio, signal);
}
