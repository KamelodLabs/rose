import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { voice } from '@/shared/continuity/voice';
import { GET, POST } from '@/app/dev-sync/route';

const origin = 'http://127.0.0.1:42158';
const project = {
  id: 'tower-001',
  name: 'Torre Norte',
  tasks: [{ id: 'task-001', title: 'Colado', due: '', blocked: false }],
  reports: [],
  documents: [],
};
const first = { project, base: 0, operation: 'publish-001' };

function request(body?: unknown, source = origin) {
  return new NextRequest(origin + '/dev-sync', {
    headers: {
      host: new URL(origin).host,
      origin: source,
      'x-duspine': 'continuity-v1',
      'content-type': 'application/json',
    },
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
  });
}
beforeEach(() => {
  vi.stubEnv('DUSPINE_LOCAL_ORIGIN', origin);
  vi.stubEnv('DUSPINE_LOCAL_DIR', mkdtempSync(join(tmpdir(), 'duspine-test-')));
});
afterEach(() => {
  vi.unstubAllEnvs();
});

it('isolates local voice requests from the ledger and rejects foreign origins', async () => {
  vi.stubEnv('DUSPINE_VOICE_DIR', '');
  const url = origin + '/dev-sync?voice=es';
  const headers = request().headers;
  expect((await GET(new NextRequest(url, { headers }))).status).toBe(503);
  const denied = request(undefined, 'https://other.invalid').headers;
  expect((await GET(new NextRequest(url, { headers: denied }))).status).toBe(404);
  expect(
    (await POST(new NextRequest(url, { headers, method: 'POST', body: JSON.stringify(first) })))
      .status,
  ).toBe(503);
  expect(await (await GET(request())).json()).toEqual({ revision: 0, projects: [] });
});

it('keeps a durable revision and rejects stale writes without clobbering other devices', async () => {
  expect((await POST(request(first))).status).toBe(200);
  const changed = { ...project, name: 'Torre Norte II' };
  const edit = { project: changed, base: 1, operation: 'rename-002' };
  expect((await POST(request(edit))).status).toBe(200);
  expect((await POST(request(first))).status).toBe(200);
  expect((await POST(request({ ...first, operation: 'other-003' }))).status).toBe(409);
  expect((await POST(request({ ...first, project: changed }))).status).toBe(409);
  vi.resetModules();
  const restored = await import('@/app/dev-sync/route');
  expect(await (await restored.GET(request())).json()).toEqual({
    revision: 2,
    projects: [{ version: 2, project: changed }],
  });
});

it('refuses foreign origins, absent enablement, production and invalid identities', async () => {
  const wrong = request();
  wrong.headers.set('host', 'localhost:42158');
  expect((await GET(wrong)).status).toBe(404);
  expect((await POST(request(first, 'https://other.test'))).status).toBe(404);
  const invalid = await POST(request({ ...first, project: { ...project, id: '' } }));
  expect(invalid.status).toBe(400);
  expect(invalid.headers.get('x-duspine')).toBe('continuity-v1');
  expect((await GET(new Request(origin + '/dev-sync'))).status).toBe(404);
  vi.stubEnv('NODE_ENV', 'production');
  expect((await GET(request())).status).toBe(404);
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('DUSPINE_LOCAL_ORIGIN', '');
  expect((await GET(request())).status).toBe(404);
});

it('keeps the local interpreter unavailable in production even when called directly', async () => {
  vi.stubEnv('NODE_ENV', 'production');
  expect((await voice(request(), {})).status).toBe(404);
});

it('omits only confirmed matching versions while keeping new and changed projects', async () => {
  await POST(request(first));
  const second = { ...project, id: 'tower-002' };
  await POST(request({ ...first, project: second, operation: 'publish-002' }));
  const client = request();
  client.headers.set(
    'x-duspine-known',
    encodeURIComponent(JSON.stringify({ [project.id]: 1, [second.id]: 2 })),
  );
  expect(await (await GET(client)).json()).toEqual({
    revision: 2,
    unchanged: [project.id],
    order: [project.id, second.id],
    projects: [{ version: 1, project: second }],
  });
  client.headers.set('x-duspine-session', 'another-session');
  expect((await (await GET(client)).json()).projects).toHaveLength(2);
  client.headers.delete('x-duspine-session');
  for (const malformed of ['%', '[]', 'a'.repeat(4100)]) {
    client.headers.set('x-duspine-known', malformed);
    expect((await (await GET(client)).json()).projects).toHaveLength(2);
  }
});
