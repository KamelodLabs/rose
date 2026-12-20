'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/shared/ui/icon';
import { matchRanges } from '@/shared/ui/search-select';
import type { SharedProject } from '@/shared/continuity/project';
import { displayDate, measure, reviewState } from '@/shared/continuity/display';

type Result = { href: string; label: string; detail: string };

function* index(p: SharedProject): Generator<Result> {
  yield { href: '/', label: 'Consultar a Dosp', detail: p.name };
  yield { href: '/campo', label: 'Registrar avance', detail: 'Campo' };
  yield { href: '/resumen', label: 'Informes de obra', detail: 'Resumen' };
  yield { href: '/alertas', label: 'Pendientes y recordatorios', detail: 'Alertas' };
  for (const t of p.tasks) {
    yield {
      href: '/programa#' + t.id,
      label: t.title,
      detail: [t.owner, 'Programa', displayDate(t.due)].filter(Boolean).join(' · '),
    };
  }
  for (const r of p.reports) {
    const files = r.files.map((f) => f.name).join(' ');
    yield {
      href: '/evidencia#' + r.id,
      label: r.title + ' · ' + measure(r),
      detail: [reviewState(r), r.note, r.authorName, files].filter(Boolean).join(' · '),
    };
  }
  yield* directory(p);
  yield* documents(p);
}

function* directory(p: SharedProject): Generator<Result> {
  for (const t of p.threads ?? []) {
    yield {
      href: '/resumen?vista=control#' + t.id,
      label: t.kind + ' · ' + t.owner,
      detail: t.events.map((e) => e.note).join(' · '),
    };
  }
  for (const m of p.members ?? []) {
    yield {
      href: '/resumen?vista=equipo#person-' + encodeURIComponent(m.name),
      label: m.name,
      detail: m.company || 'Equipo',
    };
  }
}

function* documents(p: SharedProject): Generator<Result> {
  for (const [i, f] of p.documents.entries()) {
    const meta = f.filing?.[0];
    yield {
      href: '/resumen?vista=archivos#document-' + i,
      label: meta?.title || f.name,
      detail: ['Archivos', f.name, f.folder, meta?.tags, meta?.note].filter(Boolean).join(' · '),
    };
  }
}

export function findWork(p: SharedProject, query: string) {
  const hits: Result[] = [];
  for (const item of index(p)) {
    if (matchRanges(item.label + ' ' + item.detail, query)) hits.push(item);
    if (hits.length === 30) break;
  }
  return hits;
}

export function FindWork({ project }: { project: SharedProject }) {
  const box = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, set] = useState('');
  const [visible, show] = useState(false);
  const results = visible ? findWork(project, query) : [];
  function open() {
    set('');
    show(true);
    box.current?.showModal();
    input.current?.focus();
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k' || e.repeat) return;
      if (document.querySelector('dialog[open]') && !box.current?.open) return;
      e.preventDefault();
      if (box.current?.open) box.current.close();
      else open();
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  return (
    <>
      <button
        type="button"
        aria-label="Buscar en la obra"
        aria-keyshortcuts="Control+k Meta+k"
        title="Buscar en la obra (Ctrl o ⌘ + K)"
        className="grid size-10 place-items-center rounded-control hover:bg-raised"
        onClick={open}
      >
        <Icon name="search" size={18} />
      </button>
      <dialog
        ref={box}
        aria-label="Buscar en la obra"
        onClose={() => show(false)}
        className="fixed inset-0 m-auto max-h-[75dvh] w-[min(35rem,94vw)] rounded-panel border border-line bg-canvas text-ink shadow-lg backdrop:bg-black/30"
      >
        <div className="sticky top-0 flex items-center gap-3 border-b border-line bg-canvas px-4 py-3">
          <input
            ref={input}
            type="search"
            className="min-w-0 grow bg-transparent p-2"
            aria-label="Buscar actividades, registros y personas"
            placeholder="Actividad, archivo o persona"
            value={query}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing)
                box.current?.querySelector('a')?.click();
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                box.current?.querySelector('a')?.focus();
              }
            }}
          />
          <button className="p-2 text-sm text-muted" onClick={() => box.current?.close()}>
            Cerrar
          </button>
        </div>
        <div
          className="p-2 text-sm"
          onKeyDown={(e) => {
            if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
            e.preventDefault();
            const el = e.target as HTMLElement;
            const next = e.key === 'ArrowUp' ? el.previousElementSibling : el.nextElementSibling;
            if (next instanceof HTMLElement) next.focus();
            else input.current?.focus();
          }}
        >
          {results.map(({ href, label, detail }) => (
            <Link
              key={href}
              href={href}
              prefetch={false}
              onClick={() => box.current?.close()}
              className="grid gap-1 rounded-control p-3 hover:bg-raised focus:bg-raised"
            >
              <span className="truncate font-medium">{label}</span>
              <span className="truncate text-xs text-muted">{detail}</span>
            </Link>
          ))}
          {!results.length && (
            <p role="status" className="p-4">
              Sin coincidencias en {project.name}.
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
