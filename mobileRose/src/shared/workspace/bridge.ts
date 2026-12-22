import { refreshProfile } from './coordination';
import { technical } from './formats';
import { Platform } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { File, Paths } from 'expo-file-system';
import {
  identify,
  knownVersions,
  identity,
  stageUpload,
  ackUpload,
  publishable,
  receive,
  reconcile,
  refreshInactive,
  signature,
  type Remote,
} from './continuity';
import { assertWorkspace, type Workspace, type Project } from './model';

const origin = process.env.EXPO_PUBLIC_DUSPINE_ORIGIN;
const enabled =
  __DEV__ && Platform.OS !== 'web' && origin && /^http:\/\/127\.0\.0\.1:\d+$/.test(origin);
const headers = { 'x-duspine': 'continuity-v1', 'Content-Type': 'application/json' };
const read = (uri: string) => new File(uri).base64Sync();
function write(data: string, name: string) {
  const type = technical(name);
  const ext = type ? '.' + type : (name.match(/\.(png|jpe?g|webp|pdf|heic)$/i)?.[0] ?? '.bin');
  const file = new File(Paths.document, 'duspine-' + identity() + ext);
  file.writeSync(data, { encoding: 'base64' });
  return file.uri;
}

const rejected = Symbol();
async function request(body?: string, revision?: number, state?: Workspace) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 12000);
  try {
    const response = await fetch(
      origin + '/dev-sync' + (revision === undefined ? '' : '?since=' + revision),
      {
        method: body ? 'POST' : 'GET',
        headers: state ? { ...headers, ...knownVersions(state) } : headers,
        body,
        signal: abort.signal,
      },
    );
    if (response.headers.get('x-duspine') !== 'continuity-v1') throw Error('Unconfirmed workspace');
    if (body && response.status === 400) return rejected;
    if (response.status === 409) return null;
    if (!response.ok) throw Error('Unconfirmed workspace');
    if (response.status === 204) return undefined;
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function send(p: Project) {
  if (p.outbox?.rejected) return stageUpload(p);
  const { operation, snapshot } = p.outbox!;
  const result = await request(
    JSON.stringify({
      operation,
      base: snapshot.link!.version,
      project: publishable(snapshot, read),
    }),
  );
  if (result === rejected) return { ...p, outbox: { ...p.outbox!, rejected: true } };
  return result ? ackUpload(p, result.version) : null;
}
async function exchange(p: Project, remote?: Remote) {
  const action = reconcile(p, remote?.version ?? 0);
  if (p.outbox) return send(p);
  if (action === 'pull') return receive(p, remote!, write, read);
  if (action === 'idle') return p;
  // A previous upload may have succeeded even if the response was lost.
  if (remote && JSON.stringify(remote.project) === JSON.stringify(publishable(p, read))) {
    return { ...p, link: { id: p.link!.id, version: remote.version, signature: signature(p) } };
  }
  return null;
}
type Commit = (change: (s: Workspace) => Workspace) => boolean;
function prepare(before: Workspace, commit: Commit) {
  const state = identify(before);
  if (state !== before) {
    commit(() => state);
    return 'Preparando obra';
  }
  const active = state.projects[state.active];
  if (
    active &&
    !active.privateCopy &&
    !active.outbox &&
    signature(active) !== active.link!.signature
  ) {
    const staged = stageUpload(active);
    commit((s) =>
      s === state ? { ...s, projects: s.projects.map((p) => (p === active ? staged : p)) } : s,
    );
    return 'Guardando cambios';
  }
}
const revisions = new WeakMap<Workspace, number>();
async function sync(state: Workspace, commit: Commit) {
  const revision = revisions.get(state);
  const preparing = revision === undefined && prepare(state, commit);
  if (preparing) return preparing;
  const reply = await request(undefined, revision, state);
  if (!reply) return describe(state.projects[state.active], false);
  return applyRemote(state, commit, reply);
}
function needsExchange(project: Project | undefined, unchanged: string[]): project is Project {
  if (!project || project.privateCopy) return false;
  return !!project.outbox || !unchanged.includes(project.link!.id);
}

async function applyRemote(
  state: Workspace,
  commit: Commit,
  {
    projects,
    revision,
    unchanged = [],
  }: { projects: Remote[]; revision: number; unchanged?: string[] },
) {
  const local = [...state.projects];
  let conflict = false;
  const p = local[state.active];
  if (needsExchange(p, unchanged)) {
    const next = await exchange(
      p,
      projects.find((r) => r.project.id === p.link!.id),
    );
    if (next) local[state.active] = next;
    else conflict = true;
  }
  const current = local[state.active];
  const pending = refreshPortfolio(local, projects, state.active);
  if (local.some((p, i) => p !== state.projects[i])) {
    const next = refreshProfile(state, { ...state, projects: local });
    assertWorkspace(next);
    commit((s) => (s === state ? next : acknowledge(s, state, local)));
  } else if (!conflict && !pending) revisions.set(state, revision);
  return portfolioStatus(current, conflict, pending);
}

function portfolioStatus(p: Project | undefined, conflict: boolean, pending: boolean) {
  if (pending && !conflict && !p?.outbox?.rejected) return 'Hay obras pendientes de actualizar';
  return describe(p, conflict);
}

function refreshPortfolio(local: Project[], projects: Remote[], active: number) {
  const positions = new Map(local.map((p, i) => [p.link?.id, i]));
  let pending = false;
  for (const remote of projects) {
    const index = positions.get(remote.project.id);
    if (index === active) continue;
    try {
      if (index === undefined) local.push(receive(undefined, remote, write, read));
      else local[index] = refreshInactive(local[index]!, remote, write, read);
    } catch {
      // A missing attachment in another project must not block the active one.
      pending = true;
    }
  }
  return pending;
}

function describe(p: Project | undefined, conflict: boolean) {
  if (p?.outbox?.rejected)
    return 'Cambio rechazado · Guardado solo aquí. Revisa los datos de la obra.';
  if (p?.outbox && !conflict) return 'Guardando cambios';
  if (p?.privateCopy) return 'Copia local · No se comparte';
  return conflict ? 'Hay cambios simultáneos. Tu versión sigue guardada aquí.' : 'Al día';
}

export async function preserveCopy(commit: Commit, id?: string) {
  const { projects }: { projects: Remote[] } = await request();
  const match = projects.find((r) => r.project.id === id);
  if (!match) throw Error('Missing shared version');
  const shared = receive(undefined, match, write, read);
  commit((state) => {
    const active = state.projects[state.active]!;
    if (active.link?.id !== id) return state;
    const copy = {
      ...active,
      name: active.name + ' · Copia local',
      link: undefined,
      privateCopy: true,
      outbox: undefined,
    };
    const items = state.projects.map((p, i) => (i === state.active ? shared : p));
    const next = { ...state, projects: [...items, copy], actor: undefined, role: undefined };
    assertWorkspace(next);
    return next;
  });
}

function sent(p: Project, old: Project, link: Project['link']) {
  if (!link || link.version <= p.link!.version) return p;
  if (p.outbox && p.outbox.operation === old.outbox?.operation) return ackUpload(p, link.version);
  return link.signature === signature(old) ? { ...p, link } : p;
}
function acknowledge(s: Workspace, before: Workspace, remote: Project[]) {
  return {
    ...s,
    projects: s.projects.map((p, i) => {
      const old = before.projects[i];
      if (!old || !p.link || old.link?.id !== p.link.id) return p;
      return sent(p, old, remote[i]?.link);
    }),
  };
}
export function useBridge(
  source: { state: Workspace; recovered: boolean } | null | undefined,
  commit: Commit,
  dirty: boolean,
) {
  const state = source?.state;
  const available = !!state;
  const paused = dirty || !!source?.recovered;
  const [status, setStatus] = useState(enabled ? 'Conectando…' : '');
  const latest = useRef({ state, commit, paused });
  useEffect(() => {
    latest.current = { state, commit, paused };
  }, [state, commit, paused]);
  useEffect(() => {
    if (!enabled || !available) return;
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
    // A local project is usable immediately. Let the first frame take priority over serialization.
    const idle =
      latest.current.state?.projects.length &&
      typeof requestIdleCallback === 'function' &&
      typeof cancelIdleCallback === 'function'
        ? requestIdleCallback(() => void tick(), { timeout: 800 })
        : undefined;
    if (idle === undefined) void tick();
    return () => {
      stopped = true;
      if (idle !== undefined) cancelIdleCallback(idle);
      clearTimeout(timer);
    };
  }, [available]);
  return status;
}
