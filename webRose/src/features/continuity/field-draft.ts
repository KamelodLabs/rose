import { useEffect, useRef, useState } from 'react';
import type { FileRef } from '@/shared/continuity/project';

type Draft = { note: string; files: FileRef[]; values: Record<string, string> };
export type DraftCache = Map<string, Draft | null>;
function access(id: string, draft?: Draft | null, attachments = false) {
  return new Promise<Draft | null>((resolve, reject) => {
    const open = indexedDB.open('duspine-field', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('drafts');
    open.onerror = open.onblocked = () => reject();
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('drafts', draft === undefined ? 'readonly' : 'readwrite');
      db.close();
      const store = tx.objectStore('drafts');
      const fileKey = id + '/files';
      if (draft === undefined) {
        const text = store.get(id),
          files = store.get(fileKey);
        tx.oncomplete = () =>
          resolve(text.result ? { ...text.result, files: files.result ?? [] } : null);
      } else {
        tx.oncomplete = () => resolve(null);
        if (draft === null) {
          store.delete(id);
          store.delete(fileKey);
        } else {
          store.put({ values: draft.values, note: draft.note }, id);
          if (attachments) store.put(draft.files, fileKey);
        }
      }
      tx.onabort = () => reject();
    };
  });
}
const blank: Draft = { note: '', files: [], values: {} };
const warning = 'No se pudo acceder al borrador en este navegador.';
export function useFieldDraft(id: string, cache: DraftCache) {
  const [draft, show] = useState(cache.get(id) ?? blank);
  const [loading, load] = useState(() => !cache.has(id) && typeof indexedDB !== 'undefined');
  const [status, label] = useState(cache.get(id) ? 'Borrador recuperado' : '');
  const revision = useRef(0);
  useEffect(() => {
    if (!loading) return;
    let live = true;
    void access(id)
      .then(
        (saved) => {
          if (!live || !saved) return;
          cache.set(id, saved);
          show(saved);
          label('Borrador recuperado de este navegador');
        },
        () => {
          if (live) label(warning);
        },
      )
      .finally(() => {
        if (live) load(false);
      });
    return () => {
      live = false;
    };
  }, [cache, id, loading]);
  function save(patch: Partial<Draft> | null) {
    const previous = cache.get(id) ?? draft;
    const next = patch ? { ...previous, ...patch } : null;
    cache.set(id, next);
    show(next ?? blank);
    const current = ++revision.current;
    if (typeof indexedDB === 'undefined') {
      label(next ? 'Borrador en memoria' : '');
      return;
    }
    label(next ? 'Guardando borrador…' : '');
    void access(id, next, !!patch?.files).then(
      () => {
        if (current !== revision.current) return;
        if (cache.get(id) === next) cache.delete(id);
        label(next ? 'Borrador guardado en este navegador' : '');
      },
      () => {
        if (current === revision.current) label(warning);
      },
    );
  }
  return { draft, loading, status, save };
}
