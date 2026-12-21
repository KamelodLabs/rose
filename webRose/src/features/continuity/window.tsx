import { useState, useEffect, useSyncExternalStore } from 'react';
import { Button } from '@/shared/ui/button';

function watch(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}
const hash = () => location.hash.slice(1);
const size = 40;
export function usePage<T>(items: T[], label: string, filter = '', anchorId?: (item: T) => string) {
  const anchor = useSyncExternalStore(watch, hash, () => '');
  const key = JSON.stringify([label, filter, anchor]);
  const [chosen, select] = useState({ key: '', offset: 0 });
  const last = Math.max(0, Math.floor((items.length - 1) / size) * size);
  const target = anchorId && anchor ? items.findIndex((t) => anchorId(t) === anchor) : -1;
  const offset =
    chosen.key === key
      ? Math.min(chosen.offset, last)
      : Math.floor(Math.max(target, 0) / size) * size;
  useEffect(() => {
    if (target < offset || target >= offset + size) return;
    const el = document.getElementById(anchor);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView?.({ block: 'center' });
  }, [anchor, target, offset]);
  const jump = (offset: number) => select({ key, offset });
  return {
    anchor,
    items: items.slice(offset, offset + size),
    controls: last > 0 && (
      <nav aria-label={label} className="flex flex-wrap items-center gap-2 text-sm">
        <span className="mr-auto tabular-nums" aria-live="polite">
          {offset + 1}–{Math.min(offset + size, items.length)} de {items.length}
        </span>
        <Button size="sm" variant="ghost" disabled={!offset} onClick={() => jump(0)}>
          Inicio
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={!offset}
          onClick={() => jump(offset - size)}
        >
          Anterior
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={offset === last}
          onClick={() => jump(offset + size)}
        >
          Siguiente
        </Button>
        <Button size="sm" variant="ghost" disabled={offset === last} onClick={() => jump(last)}>
          Final
        </Button>
      </nav>
    ),
  };
}
