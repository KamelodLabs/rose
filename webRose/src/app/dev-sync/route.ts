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

const headers = { 'cache-control': 'no-store', 'x-duspine': 'continuity-v1' };

export async function GET(request: Request) {
  if (!allowed(request)) return new Response(null, { status: 404 });
  if (new URL(request.url).searchParams.get('voice') === 'es') return voice(request, headers);
  const { revision, projects } = readLedger();
  if (new URL(request.url).searchParams.get('since') === String(revision))
    return new Response(null, { status: 204, headers });
  return Response.json({ revision, projects }, { headers });
}

export async function POST(request: Request) {
  if (!allowed(request)) return new Response(null, { status: 404 });
  if (new URL(request.url).searchParams.get('voice') === 'es') return voice(request, headers);
  const change = await request.json().catch(() => null);
  if (!validChange(change)) return new Response(null, { status: 400 });
  const version = publish(change);
  return Response.json({ version }, { status: version === null ? 409 : 200, headers });
}
