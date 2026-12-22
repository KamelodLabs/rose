import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

let busy = false;
const limit = 1048576;
function tools() {
  const base = process.env.DUSPINE_VOICE_DIR;
  if (!base) return;
  const python = join(
    base,
    'venv',
    process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
  );
  const model = join(base, 'vosk-model-small-es-0.42');
  const script = join(base, '../../webRose/scripts/voice.py');
  if ([python, model, script].every((path) => existsSync(path))) return { python, model, script };
}

async function audio(request: Request) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  if (!reader) return;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      return;
    }
    chunks.push(value);
  }
  if (size) return Buffer.concat(chunks);
}

export async function voice(request: Request, headers: HeadersInit) {
  // The interpreter and model belong to the local development environment.
  if (process.env.NODE_ENV === 'production') return new Response(null, { status: 404, headers });
  const worker = tools();
  if (!worker || busy) return new Response(null, { status: 503, headers });
  if (request.method === 'GET') return new Response(null, { status: 204, headers });
  if (request.headers.get('content-type') !== 'audio/mp4')
    return new Response(null, { status: 415, headers });
  const data = await audio(request);
  if (!data) return new Response(null, { status: 413, headers });
  if (busy) return new Response(null, { status: 503, headers });
  busy = true;
  try {
    const result = await new Promise<string>((resolve, reject) => {
      const child = execFile(
        worker.python,
        ['-I', '-B', worker.script, worker.model],
        { windowsHide: true, timeout: 23000, signal: request.signal },
        (err, out) => (err ? reject(err) : resolve(out)),
      );
      child.stdin?.on('error', reject);
      child.stdin?.end(data);
    });
    return Response.json({ text: JSON.parse(result).text }, { headers });
  } catch {
    return new Response(null, { status: 422, headers });
  } finally {
    busy = false;
  }
}
