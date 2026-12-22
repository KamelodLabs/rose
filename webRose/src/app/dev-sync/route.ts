import { randomUUID } from 'node:crypto';
import { voice } from '@/shared/continuity/voice';
import { validChange } from '@/shared/continuity/project';
import { publish, readLedger } from '@/shared/continuity/store';

function allowed(request: Request) {
  const origin = process.env.DUSPINE_LOCAL_ORIGIN;
  const sender = request.headers.get('origin');
  return (
    process.env.NODE_ENV !== 'production' &&
    !!origin &&
    /^http:\/\/127\.0\.0\.1:\d+$/.test(origin) &&
    request.headers.get('host') === new URL(origin).host &&
    (!sender || sender === origin) &&
    request.headers.get('x-duspine') === 'continuity-v1'
  );
}

const session = randomUUID();
const headers = {
  'x-duspine-session': session,
  'cache-control': 'no-store',
  'x-duspine': 'continuity-v1',
};

function knownVersions(request: Request): Map<string, unknown> {
  const raw = request.headers.get('x-duspine-known');
  if (!raw || raw.length > 4096) return new Map();
  try {
    const data = JSON.parse(decodeURIComponent(raw));
    return new Map(
      data && typeof data === 'object' && !Array.isArray(data) ? Object.entries(data) : [],
    );
  } catch {
    return new Map();
  }
}

export async function GET(request: Request) {
  if (!allowed(request)) return new Response(null, { status: 404 });
  if (new URL(request.url).searchParams.get('voice') === 'es') return voice(request, headers);
  const { revision, projects } = readLedger();
  const previous = request.headers.get('x-duspine-session');
  if (previous && previous !== session) return Response.json({ revision, projects }, { headers });
  if (new URL(request.url).searchParams.get('since') === String(revision))
    return new Response(null, { status: 204, headers });
  const known = knownVersions(request);
  if (!known.size) return Response.json({ revision, projects }, { headers });
  const unchanged: string[] = [];
  const changed = projects.filter(({ project, version }) => {
    if (known.get(project.id) !== version) return true;
    unchanged.push(project.id);
    return false;
  });
  return Response.json(
    { revision, projects: changed, unchanged, order: projects.map((s) => s.project.id) },
    { headers },
  );
}

export async function POST(request: Request) {
  if (!allowed(request)) return new Response(null, { status: 404 });
  if (new URL(request.url).searchParams.get('voice') === 'es') return voice(request, headers);
  const change = await request.json().catch(() => null);
  if (!validChange(change)) return new Response(null, { status: 400, headers });
  const version = publish(change);
  return Response.json({ version }, { status: version === null ? 409 : 200, headers });
}
