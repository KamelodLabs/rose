'use client';
import { exchangeQueue } from './exchange-queue';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Change, SharedProject, Snapshot } from '@/shared/continuity/project';

import { cache, type Replica } from './replica-cache';
const headers = { 'x-duspine': 'continuity-v1', 'Content-Type': 'application/json' };
const revisions = new WeakMap<Replica, number>();
function syncHeaders(state: Replica) {
  if (!state.session) return headers;
  const scoped = { ...headers, 'x-duspine-session': state.session };
  const known = Object.fromEntries(state.projects.map((s) => [s.project.id, s.version]));
  const encoded = encodeURIComponent(JSON.stringify(known));
  return encoded.length <= 4096 ? { ...scoped, 'x-duspine-known': encoded } : scoped;
}

type Update = { projects: Snapshot[]; revision: number; unchanged?: string[]; order?: string[] };
function mergeProjects(state: Replica, update: Update) {
  if (!update.unchanged) return update.projects;
  const kept = new Set(update.unchanged);
  const byId = new Map(
    state.projects.filter((s) => kept.has(s.project.id)).map((s) => [s.project.id, s]),
  );
  for (const s of update.projects) byId.set(s.project.id, s);
  if (
    !update.order ||
    update.order.length !== byId.size ||
    new Set(update.order).size !== byId.size
  )
    throw Error('Incomplete workspace');
  return update.order.map((id) => {
    const snapshot = byId.get(id);
    if (!snapshot) throw Error('Missing project');
    return snapshot;
  });
}

function protectRejected(state: Replica, incoming: Snapshot[]) {
  if (!state.rejected?.length) return incoming;
  const retained = state.projects.filter((s) => state.rejected!.includes(s.project.id));
  const local = new Map(retained.map((s) => [s.project.id, s]));
  const projects = incoming.map((s) => local.get(s.project.id) ?? s);
  for (const s of retained) if (!projects.includes(s)) projects.push(s);
  return projects;
}

async function pull(state: Replica, response: Response) {
  const update: Update = await response.json();
  const projects = protectRejected(state, mergeProjects(state, update));
  const session = response.headers.get('x-duspine-session') ?? undefined;
  const same =
    session === state.session &&
    projects.length === state.projects.length &&
    projects.every((s, i) => s === state.projects[i]);
  const next = same ? state : { ...state, projects, session };
  if (Number.isInteger(update.revision)) revisions.set(next, update.revision);
  return next;
}

export async function exchange(state: Replica) {
  const since = revisions.get(state);
  const response = await fetch(since === undefined ? '/dev-sync' : '/dev-sync?since=' + since, {
    headers: syncHeaders(state),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok || response.headers.get('x-duspine') !== 'continuity-v1') throw Error();
  const change = state.pending[0];
  if (!change) {
    if (response.status === 204) return state;
    return pull(state, response);
  }
  if (response.body) await response.body.cancel();
  return sendPending(state, change);
}
function rejectedChange(state: Replica, change: Change): Replica {
  const id = change.project.id;
  const pending = state.pending.slice(1);
  const newer = pending.find((c) => c.project.id === id);
  // Each queued edit is a complete snapshot. The rejected write consumed no version.
  if (newer)
    return {
      ...state,
      pending: pending.map((c) => (c.project.id === id ? { ...c, base: c.base - 1 } : c)),
    };
  return { ...state, pending, rejected: [...(state.rejected ?? []), id] };
}

async function sendPending(state: Replica, change: Change) {
  const result = await fetch('/dev-sync', {
    method: 'POST',
    headers,
    body: JSON.stringify(change),
    signal: AbortSignal.timeout(15000),
  });
  if (result.status === 400 && result.headers.get('x-duspine') === 'continuity-v1')
    return rejectedChange(state, change);
  if (result.status === 409) return null;
  if (!result.ok || result.headers.get('x-duspine') !== 'continuity-v1') throw Error();
  const { version } = await result.json();
  if (version !== change.base + 1) throw Error();
  return {
    ...state,
    projects: state.projects.map((s) =>
      s.project.id === change.project.id ? { ...s, version } : s,
    ),
    pending: state.pending.slice(1),
  };
}
function copyReplica({ projects, pending, rejected, recoveries }: Replica): Replica {
  const first = pending[0]!.project.id;
  const latest = projects.find((s) => s.project.id === first)!.project;
  const project = { ...latest, id: crypto.randomUUID(), name: latest.name + ' · Copia local' };
  return {
    rejected,
    recoveries,
    projects: [...projects.filter((s) => s.project.id !== first), { version: 0, project }],
    pending: [
      ...pending.filter((c) => c.project.id !== first),
      { base: 0, project, operation: crypto.randomUUID() },
    ],
  };
}
export function enqueue(replica: Replica, project: SharedProject, paired: boolean): Replica {
  const { projects, pending } = replica;
  const previous = projects.find((s) => s.project.id === project.id);
  const version = previous?.version ?? 0;
  const base = version + pending.filter((p) => p.project.id === project.id).length;
  const change = { operation: crypto.randomUUID(), base, project };
  const next = {
    recoveries: replica.recoveries,
    rejected: replica.rejected?.filter((id) => id !== project.id),
    session: replica.session,
    projects: previous
      ? projects.map((s) => (s === previous ? { version, project } : s))
      : [...projects, { version, project }],
    pending: paired ? [...pending, change] : [],
  };
  const since = revisions.get(replica);
  if (since !== undefined) revisions.set(next, since);
  return next;
}
function syncStatus(state: Replica) {
  if (state.pending.length) return 'Guardando';
  if (state.rejected?.length) return 'Cambios rechazados · Solo en este navegador';
  return 'Al día';
}

function useReplica(paired: boolean) {
  const [replica, setReplica] = useState<Replica>({ projects: [], pending: [] });
  const [status, setStatus] = useState(paired ? 'Conectando' : 'Abriendo obras');
  const current = useRef(replica);
  const replace = useCallback(
    (change: Replica) => {
      const next = { ...change, token: crypto.randomUUID() };
      const since = revisions.get(change);
      if (since !== undefined) revisions.set(next, since);
      const prior = current.current;
      current.current = next;
      setReplica(next);
      void cache(paired, next, prior)
        .then((saved) => {
          if (current.current !== next) return;
          if (saved !== next) {
            current.current = saved;
            setReplica(saved);
          }
          if (!paired) setStatus('Guardado en este navegador');
        })
        .catch(() => setStatus('No se pudo guardar en este navegador'));
    },
    [paired, current, setReplica, setStatus],
  );

  return { replica, setReplica, status, setStatus, current, replace };
}
export function useProjects(paired: boolean) {
  const { replica, setReplica, status, setStatus, current, replace } = useReplica(paired);
  const queue = useRef<ReturnType<typeof exchangeQueue> | null>(null);
  const [conflict, setConflict] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stopped = false;
    const sync = exchangeQueue(tick, () => current.current.pending.length > 0);
    async function tick() {
      const before = current.current;
      try {
        const next = await exchange(before);
        if (stopped || before !== current.current) return;
        if (!next) {
          setConflict(true);
          setStatus('Hay cambios simultáneos');
          return;
        }
        setConflict(false);
        if (before !== next) replace(next);
        if (next.pending.length) sync.request();
        setStatus(syncStatus(next));
      } catch {
        if (!stopped) setStatus('Sin conexión · Cambios locales');
      }
    }
    void cache(paired)
      .then((saved) => {
        if (stopped) return;
        current.current = saved;
        setReplica(saved);
        if (!paired) setStatus('En este navegador');
      })
      .catch(() => setStatus('Sin caché local'))
      .finally(() => {
        if (!stopped) {
          setReady(true);
          if (paired) {
            queue.current = sync;
            void sync.start();
          }
        }
      });
    return () => {
      stopped = true;
      queue.current = null;
      sync.stop();
    };
  }, [replace, paired, current, setReplica, setStatus]);
  function update(project: SharedProject) {
    replace(enqueue(current.current, project, paired));
    setStatus('Guardando');
    queue.current?.request();
  }
  function preserveCopy() {
    replace(copyReplica(current.current));
    queue.current?.request();
    setConflict(false);
  }
  function restore(key: string) {
    const next = restoreCopy(current.current, key, paired);
    if (!next) return;
    replace(next);
    setStatus('Guardando');
    queue.current?.request();
  }
  const { projects, rejected, recoveries } = replica;
  return { projects, rejected, recoveries, restore, update, status, conflict, preserveCopy, ready };
}

function restoreCopy(previous: Replica, key: string, paired: boolean) {
  const found = previous.recoveries?.find((r) => r.key === key);
  if (!found) return;
  const id = key;
  const project = {
    ...found.project,
    id,
    name: found.project.name.slice(0, 70) + ' · Copia recuperada ' + id.slice(0, 4),
  };
  const next = enqueue(previous, project, paired);
  next.recoveries = previous.recoveries?.filter((r) => r.key !== key);
  if (paired) next.pending[next.pending.length - 1]!.operation = key;
  return next;
}
