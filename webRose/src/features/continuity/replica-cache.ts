import type { Change, SharedProject, Snapshot } from '@/shared/continuity/project';

type Recovery = { key: string; project: SharedProject; date: string };
export type Replica = {
  session?: string;
  rejected?: string[];
  projects: Snapshot[];
  pending: Change[];
  recoveries?: Recovery[];
  token?: string;
};

function dirty(state: Replica, id: string) {
  return state.pending.some((c) => c.project.id === id) || state.rejected?.includes(id);
}

function different(a: Snapshot | undefined, b: Snapshot | undefined) {
  if (a === b) return false;
  if (!a || !b || a.version !== b.version) return true;
  return JSON.stringify(a.project) !== JSON.stringify(b.project);
}

function keepSaved(target: Replica, saved: Replica, row: Snapshot) {
  const id = row.project.id;
  const index = target.projects.findIndex((s) => s.project.id === id);
  target.projects = target.projects.slice();
  if (index === -1) target.projects.push(row);
  else target.projects[index] = row;
  target.pending = target.pending
    .filter((c) => c.project.id !== id)
    .concat(saved.pending.filter((c) => c.project.id === id));
  target.rejected = target.rejected?.filter((key) => key !== id);
  if (saved.rejected?.includes(id)) target.rejected = [...(target.rejected ?? []), id];
}

function mergeRecovery(saved: Replica, before: Replica, next: Replica) {
  const previous = new Set(before.recoveries?.map((r) => r.key));
  const result = new Map(saved.recoveries?.map((r) => [r.key, r]));
  for (const entry of next.recoveries ?? []) {
    if (!previous.has(entry.key)) result.set(entry.key, entry);
    previous.delete(entry.key);
  }
  for (const key of previous) result.delete(key);
  return Array.from(result.values());
}

// Only needed when another tab committed between our read and write.
// Refreshes must not evict unsent edits. Divergent local edits are kept
// outside the shared queue until the user explicitly requests a copy.
export function reconcile(saved: Replica, before: Replica, next: Replica, paired: boolean) {
  const recoveries = mergeRecovery(saved, before, next);
  const result = { ...next, recoveries, token: crypto.randomUUID() };
  for (const row of saved.projects) {
    const id = row.project.id;
    if (paired && !dirty(saved, id)) continue;
    const prior = before.projects.find((s) => s.project.id === id);
    const incoming = next.projects.find((s) => s.project.id === id);
    if (!different(row, prior) || !different(row, incoming)) continue;
    if (!different(prior, incoming) || (paired && !dirty(next, id))) {
      keepSaved(result, saved, row);
    } else {
      recoveries.push({
        key: crypto.randomUUID(),
        date: new Date().toISOString(),
        project: row.project,
      });
    }
  }
  return result;
}

function writeReplica(
  store: IDBObjectStore,
  { paired, before, next }: { paired: boolean; before: Replica; next: Replica },
  commit: (data: Replica) => void,
) {
  const token = store.get('token');
  token.onsuccess = () => {
    if (token.result === before.token) return commit(next);
    const current = store.get('current');
    current.onsuccess = () =>
      commit(current.result ? reconcile(current.result, before, next, paired) : next);
  };
}

export function cache(paired: boolean, write?: Replica, before?: Replica) {
  return new Promise<Replica>((resolve, reject) => {
    const db = indexedDB.open(paired ? 'duspine-workspace' : 'duspine-browser', 1);
    db.onerror = () => reject(db.error);
    db.onupgradeneeded = () => db.result.createObjectStore('replica');
    db.onsuccess = () => {
      const tx = db.result.transaction('replica', write ? 'readwrite' : 'readonly');
      const store = tx.objectStore('replica');
      let saved: Replica;
      if (write && before)
        writeReplica(store, { paired, before, next: write }, (data) => {
          saved = data;
          store.put(data, 'current');
          store.put(data.token, 'token');
        });
      else {
        const op = store.get('current');
        op.onsuccess = () => {
          saved = op.result ?? { projects: [], pending: [] };
        };
      }
      tx.oncomplete = () => {
        db.result.close();
        resolve(saved);
      };
      tx.onabort = () => {
        db.result.close();
        reject(tx.error);
      };
    };
  });
}
