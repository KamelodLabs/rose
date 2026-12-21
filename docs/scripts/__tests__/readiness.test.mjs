import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expoPort, matchesPair, expoWait, launcherWait, pairedSite } from '../readiness.mjs';
test('permits slow cold starts but rejects stale or mismatched launch metadata', async () => {
  assert.ok(expoWait > 90_000 && launcherWait > expoWait);
  const origin = 'http://127.0.0.1:3100';
  const meta = {
    host: '127.0.0.1',
    mode: 'localhost',
    port: 8181,
    expoGoUrl: 'exp://127.0.0.1:8181',
    pairedOrigin: origin,
  };
  assert.equal(matchesPair(meta, origin), true);
  assert.equal(matchesPair(meta, origin + '1'), false);
  assert.equal(matchesPair({ ...meta, port: 8182 }, origin), false);
  assert.equal(await pairedSite(origin, async () => new Response('unrelated')), false);
  assert.equal(
    await pairedSite(
      origin,
      async () => new Response(null, { headers: { 'x-duspine': 'continuity-v1' } }),
    ),
    true,
  );
});

test('reserves the pending API port before the API process binds', async () => {
  const free = async (port) => port !== 8182;
  assert.equal(await expoPort(8181, free, '8181'), 8183);
  assert.equal(await expoPort(8181, free), 8181);
});
