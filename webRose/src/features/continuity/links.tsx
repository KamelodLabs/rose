import { useEffect, useRef, useState } from 'react';
import type { Activity } from '@/shared/continuity/project';
import { Button } from '@/shared/ui/button';
import { reviseDates } from './plan';

function path(from: DOMRect, to: DOMRect, origin: DOMRect) {
  const x = from.right - origin.left;
  const y = from.top + from.height / 2 - origin.top;
  const end = to.left - origin.left;
  const top = to.top + to.height / 2 - origin.top;
  const bend = end - x > 20 ? (x + end) / 2 : x + 6;
  const lane = y + Math.sign(top - y) * 20;
  return [
    'M',
    x,
    y,
    'H',
    bend,
    'V',
    lane,
    'H',
    end - 7,
    'V',
    top,
    'H',
    end,
    'm -5 -4 l 5 4 -5 4',
  ].join(' ');
}
export function Connectors({ rows }: { rows: Activity[] }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const svg = ref.current!;
    const table = svg.parentElement!.querySelector('table')!;
    function draw() {
      const root = table.getBoundingClientRect();
      const positions = new Map<string, DOMRect>();
      table.querySelectorAll('tr[id]').forEach((row) => {
        const bar = row.querySelector('[data-bar]');
        if (bar) positions.set(row.id, bar.getBoundingClientRect());
      });
      const paths: string[] = [];
      for (const row of rows) {
        const to = positions.get(row.id);
        if (!to) continue;
        for (const id of row.after ?? []) {
          const from = positions.get(id);
          if (from) paths.push(path(from, to, root));
        }
      }
      svg.setAttribute('width', String(root.width));
      svg.setAttribute('height', String(root.height));
      svg.querySelector('path')!.setAttribute('d', paths.join(' '));
    }
    draw();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(draw);
    observer.observe(table);
    table.querySelectorAll('tr').forEach((row) => observer.observe(row));
    return () => observer.disconnect();
  }, [rows]);
  return (
    <svg className="schedule-links" ref={ref} aria-hidden="true">
      <path fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function proposal(tasks: Activity[], before: Activity, after: Activity) {
  const links = after.after ?? [];
  const remove = links.includes(before.id);
  const lags = { ...after.plan?.lags };
  delete lags[before.id];
  const change = {
    ...after,
    after: remove ? links.filter((id) => id !== before.id) : [...links, before.id],
  };
  if (remove && after.plan) change.plan = { ...after.plan, lags };
  try {
    const next = reviseDates(tasks, change);
    return { next, remove };
  } catch (error) {
    return { error: (error as Error).message, remove };
  }
}
export function useLinks(tasks: Activity[], save: (rows: Activity[]) => void) {
  const [ids, set] = useState<string[]>();
  const first = tasks.find((t) => t.id === ids?.[0]);
  const second = tasks.find((t) => t.id === ids?.[1]);
  const result = first && second ? proposal(tasks, first, second) : undefined;
  function choose(t: Activity) {
    if (first?.id === t.id) set([]);
    else set(first ? [first.id, t.id] : [t.id]);
  }
  function apply() {
    if (result?.next) save(result.next);
    set(undefined);
  }
  return {
    active: !!ids,
    first,
    second,
    result,
    choose,
    apply,
    start: () => set([]),
    close: () => set(undefined),
  };
}
function instruction(first?: Activity, second?: Activity) {
  if (!first) return 'Elige la predecesora';
  return first.title + ' → ' + (second?.title ?? 'Elige la sucesora');
}
export function LinkTools({ links }: { links: ReturnType<typeof useLinks> }) {
  const { active, first, second, result } = links;
  if (!active)
    return (
      <Button size="sm" variant="secondary" onClick={links.start}>
        Vincular actividades
      </Button>
    );
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span role="status">{instruction(first, second)}</span>
      {result?.error && <span role="alert">{result.error}</span>}
      {result?.next && (
        <Button size="sm" onClick={links.apply}>
          {result.remove ? 'Quitar vínculo' : 'Confirmar vínculo'}
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={links.close}>
        Cancelar vínculo
      </Button>
    </div>
  );
}
