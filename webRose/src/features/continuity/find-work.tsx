'use client';
import { documentAnchors } from './catalog';
import { shiftText } from '@/shared/continuity/shift';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/shared/ui/icon';

import type { SharedProject } from '@/shared/continuity/project';
import { displayDate, measure, reviewState } from '@/shared/continuity/display';

const groups = ['Accesos', 'Actividades', 'Evidencia', 'Control', 'Equipo', 'Archivos'] as const;
type Group = (typeof groups)[number];
type Result = { group: Group; href: string; label: string; detail: string };

function* index(p: SharedProject): Generator<Result> {
  yield { group: 'Accesos', href: '/', label: 'Consultar a Dosp', detail: p.name };
  yield { group: 'Accesos', href: '/campo', label: 'Registrar avance', detail: 'Campo' };
  yield { group: 'Accesos', href: '/resumen', label: 'Informes de obra', detail: 'Resumen' };
  yield {
    group: 'Accesos',
    href: '/alertas',
    label: 'Pendientes y recordatorios',
    detail: 'Alertas',
  };
  for (const [label, href] of [
    ['Programa de obra', '/programa'],
    ['Evidencia', '/evidencia'],
    ['Costos', '/resumen?vista=costos'],
    ['Control', '/resumen?vista=control'],
    ['Equipo', '/resumen?vista=equipo'],
    ['Archivos', '/resumen?vista=archivos'],
  ] as const)
    yield { group: 'Accesos', label, href, detail: p.name };
  for (const t of p.tasks) {
    yield {
      group: 'Actividades',
      href: '/programa#' + t.id,
      label: t.title,
      detail: [t.owner, 'Programa', displayDate(t.due)].filter(Boolean).join(' · '),
    };
  }
  for (const r of p.reports) {
    const files = r.files.map((f) => f.name).join(' ');
    yield {
      group: 'Evidencia',
      href: '/evidencia#' + r.id,
      label: r.title + ' · ' + measure(r),
      detail: [reviewState(r), r.note, shiftText(r.shiftLog), r.authorName, files]
        .filter(Boolean)
        .join(' · '),
    };
  }
  yield* directory(p);
  yield* documents(p);
}

function* directory(p: SharedProject): Generator<Result> {
  for (const t of p.threads ?? []) {
    yield {
      group: 'Control',
      href: '/resumen?vista=control#' + t.id,
      label: t.kind + ' · ' + t.owner,
      detail: t.events.map((e) => e.note).join(' · '),
    };
  }
  for (const m of p.members ?? []) {
    yield {
      group: 'Equipo',
      href: '/resumen?vista=equipo#person-' + encodeURIComponent(m.name),
      label: m.name,
      detail: m.company || 'Equipo',
    };
  }
}

function* documents(p: SharedProject): Generator<Result> {
  const anchors = documentAnchors(p.documents);
  for (const [i, f] of p.documents.entries()) {
    const meta = f.filing?.[0];
    yield {
      group: 'Archivos',
      href: '/resumen?vista=archivos#' + anchors[i],
      label: meta?.title || f.name,
      detail: ['Archivos', f.name, f.folder, meta?.tags, meta?.note].filter(Boolean).join(' · '),
    };
  }
}

const folded = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
type Entry = { item: Result; text: string };
const indexes = new WeakMap<SharedProject, Entry[]>();
function entries(project: SharedProject) {
  const existing = indexes.get(project);
  if (existing) return existing;
  const rows = Array.from(index(project), (item) => ({
    item,
    text: folded(item.label + ' ' + item.detail),
  }));
  indexes.set(project, rows);
  return rows;
}
export function findWork(p: SharedProject, query: string) {
  const words = folded(query).split(/\s+/).filter(Boolean);
  const hits: Result[] = [];
  for (const row of entries(p)) {
    if (words.every((word) => row.text.includes(word))) hits.push(row.item);
  }
  return hits;
}

export function FindWork({ project }: { project: SharedProject }) {
  const box = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, set] = useState('');
  const [visible, show] = useState(false);
  const [group, select] = useState<Group | 'Todo'>('Todo');
  const [limit, expand] = useState(30);
  const hits = useMemo(() => (visible ? findWork(project, query) : []), [visible, project, query]);
  const results = group === 'Todo' ? hits : hits.filter((item) => item.group === group);
  function changeGroup(value: Group | 'Todo') {
    select(value);
    expand(30);
    input.current?.focus();
  }
  function open() {
    set('');
    select('Todo');
    expand(30);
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
        aria-keyshortcuts="Control+k Meta+k"
        title="Buscar en la obra (Ctrl o ⌘ + K)"
        className="flex h-10 items-center gap-2 px-2 md:border md:border-line rounded-control hover:bg-raised"
        onClick={open}
      >
        <Icon name="search" size={18} />
        <span className="sr-only md:not-sr-only md:text-sm">Buscar</span>
        <kbd className="hidden text-xs text-muted lg:inline">Ctrl K</kbd>
        <span className="sr-only"> en la obra</span>
      </button>
      <dialog
        ref={box}
        aria-label="Buscar en la obra"
        onClose={() => show(false)}
        className="fixed inset-0 m-auto max-h-[75dvh] w-[min(35rem,94vw)] rounded-panel border border-line bg-canvas text-ink shadow-lg backdrop:bg-black/30"
      >
        <div className="sticky top-0 z-10 bg-canvas">
          <div className="flex items-center gap-3 border-b border-line bg-canvas px-4 py-3">
            <input
              ref={input}
              type="search"
              className="min-w-0 grow bg-transparent p-2"
              aria-label="Buscar actividades, registros y personas"
              placeholder="Actividad, archivo o persona"
              value={query}
              onChange={(e) => {
                set(e.target.value);
                expand(30);
              }}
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
            role="group"
            aria-label="Tipo de resultado"
            className="flex flex-wrap gap-1 border-b border-line p-2"
          >
            {(['Todo', ...groups] as const).map((name) => {
              const count =
                name === 'Todo' ? hits.length : hits.filter((item) => item.group === name).length;
              if (!count && name !== group && name !== 'Todo') return null;
              return (
                <button
                  key={name}
                  aria-pressed={group === name}
                  onClick={() => changeGroup(name)}
                  className="rounded-control px-3 py-2 text-xs hover:bg-raised aria-pressed:bg-ink aria-pressed:text-canvas"
                >
                  {name} {count}
                </button>
              );
            })}
          </div>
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
          {results.slice(0, limit).map(({ href, label, detail, group: category }) => (
            <Link
              key={href}
              href={href}
              prefetch={false}
              onClick={() => box.current?.close()}
              className="grid gap-1 rounded-control p-3 hover:bg-raised focus:bg-raised"
            >
              <span className="truncate font-medium">{label}</span>
              <span className="truncate text-xs text-muted">
                {category === 'Accesos' || category === 'Archivos' || category === 'Actividades'
                  ? detail
                  : category + ' · ' + detail}
              </span>
            </Link>
          ))}
          {results.length > limit && (
            <button
              className="w-full rounded-control p-3 font-medium hover:bg-raised"
              onClick={() => expand(limit + 30)}
            >
              Ver más resultados ({results.length - limit} restantes)
            </button>
          )}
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
