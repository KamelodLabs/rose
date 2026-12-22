// A cold Metro cache can take several minutes on Windows. The supervisor also waits for pnpm.
export const expoWait = 240_000;
export const launcherWait = expoWait + 30_000;

export function matchesPair(meta, origin) {
  return (
    meta?.mode === 'localhost' &&
    meta.host === '127.0.0.1' &&
    Number.isInteger(meta.port) &&
    meta.expoGoUrl === 'exp://127.0.0.1:' + meta.port &&
    meta.pairedOrigin === origin
  );
}

export async function pairedSite(origin, request = fetch) {
  if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin)) return false;
  try {
    const response = await request(origin + '/dev-sync', {
      redirect: 'manual',
      headers: { 'x-duspine': 'continuity-v1' },
      signal: AbortSignal.timeout(7500),
    });
    await response.body?.cancel();
    return response.ok && response.headers.get('x-duspine') === 'continuity-v1';
  } catch {
    return false;
  }
}

export async function expoPort(start, probePort, reserved) {
  for (let port = start; port < start + 100; port += 1) {
    if (port !== Number(reserved) && (await probePort(port))) return port;
  }
  throw new Error(`No free TCP port found from ${start} to ${start + 99}.`);
}
