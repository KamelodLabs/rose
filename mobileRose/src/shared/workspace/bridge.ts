import { Platform } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { File, Paths } from 'expo-file-system';
import {
  identify,
  identity,
  publishable,
  receive,
  reconcile,
  signature,
  type Remote,
} from './continuity';
import { decode, type Workspace, type Project } from './model';

const origin = process.env.EXPO_PUBLIC_DUSPINE_ORIGIN;
const enabled =
  __DEV__ && Platform.OS !== 'web' && origin && /^http:\/\/127\.0\.0\.1:\d+$/.test(origin);
const headers = { 'x-duspine': 'continuity-v1', 'Content-Type': 'application/json' };
const read = (uri: string) => new File(uri).base64Sync();
function write(data: string, name: string) {
  const ext = name.match(/\.(png|jpe?g|webp|pdf|heic)$/i)?.[0] ?? '.bin';
  const file = new File(Paths.document, 'duspine-' + identity() + ext);
  file.writeSync(data, { encoding: 'base64' });
  return file.uri;
}

async function request(body?: string) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 12000);
  try {
    const response = await fetch(origin + '/dev-sync', {
      method: body ? 'POST' : 'GET',
      headers,
      body,
      signal: abort.signal,
    });
    if (!response.ok || response.headers.get('x-duspine') !== 'continuity-v1')
      throw Error('Unconfirmed workspace');
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function send(p: Project) {
  const result = await request(
    JSON.stringify({ operation: identity(), base: p.link!.version, project: publishable(p, read) }),
  );
  return { ...p, link: { id: p.link!.id, version: result.version, signature: signature(p) } };
}
async function exchange(p: Project, remote?: Remote) {
  const action = reconcile(p, remote?.version ?? 0);
  if (action === 'push') return send(p);
  if (action === 'pull') return receive(p, remote!, write);
  if (action === 'idle') return p;
  // A previous upload may have succeeded even if the response was lost.
  if (remote && JSON.stringify(remote.project) === JSON.stringify(publishable(p, read))) {
    return { ...p, link: { id: p.link!.id, version: remote.version, signature: signature(p) } };
  }
  return null;
}
type Commit = (change: (s: Workspace) => Workspace) => boolean;
async function sync(before: Workspace, commit: Commit) {
  const state = identify(before);
  if (state !== before) {
    commit(() => state);
    return 'Preparando obra';
  }
  const { projects }: { projects: Remote[] } = await request();
  const local = [...state.projects];
  let conflict = false;
  for (const [i, p] of local.entries()) {
    const next = await exchange(
      p,
      projects.find((r) => r.project.id === p.link!.id),
    );
    if (next) local[i] = next;
    else conflict = true;
  }
  for (const remote of projects) {
    if (!local.some((p) => p.link?.id === remote.project.id))
      local.push(receive(undefined, remote, write));
  }
  if (local.some((p, i) => p !== state.projects[i])) {
    const next = { ...state, projects: local };
    decode(JSON.stringify(next));
    commit((s) => (s === state ? next : acknowledge(s, state, local)));
  }
  return conflict ? 'Hay cambios simultáneos. Tu versión sigue guardada aquí.' : 'Al día';
}

function acknowledge(s: Workspace, before: Workspace, remote: Project[]) {
  return {
    ...s,
    projects: s.projects.map((p, i) => {
      const old = before.projects[i];
      if (!old || !p.link || old.link?.id !== p.link.id) return p;
      const link = remote[i]?.link;
      if (link && link.version > p.link.version && link.signature === signature(old))
        return { ...p, link };
      return p;
    }),
  };
}
export function useBridge(
  source: { state: Workspace; recovered: boolean } | null,
  commit: Commit,
  dirty: boolean,
) {
  const state = source?.state;
  const paused = dirty || !!source?.recovered;
  const [status, setStatus] = useState('');
  const latest = useRef({ state, commit, paused });
  useEffect(() => {
    latest.current = { state, commit, paused };
  }, [state, commit, paused]);
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function tick() {
      const current = latest.current;
      if (current.state && !current.paused) {
        const message = await sync(
          current.state,
          (change) => !stopped && latest.current.commit(change),
        ).catch(() => 'Sin conexión · Cambios locales');
        if (!stopped) setStatus(message);
      }
      if (!stopped) timer = setTimeout(tick, 3000);
    }
    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);
  return status;
}
