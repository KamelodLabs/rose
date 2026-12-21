'use client';
import { SiteSettings } from './site-settings';
import { useRef, useState } from 'react';
import { Icon } from '@/shared/ui/icon';
import { matchRanges } from '@/shared/ui/search-select';
import type { SharedProject } from '@/shared/continuity/project';

type Props = {
  signOut?: () => void;
  restricted?: boolean;
  manage?: (project: SharedProject) => void;
  projects: { project: SharedProject }[];
  active: string;
  choose: (value: string) => void;
};
type List = 'favorites' | 'recent';
function load(key: List): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem('duspine.works.' + key) ?? '[]');
    return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}
function save(key: List, ids: string[]) {
  try {
    localStorage.setItem('duspine.works.' + key, JSON.stringify(ids));
    return true;
  } catch {
    return false;
  }
}
function Site({
  project: p,
  current,
  choose,
  favorite,
  toggle,
}: {
  project: SharedProject;
  current: boolean;
  choose: Props['choose'];
  favorite: boolean;
  toggle: () => void;
}) {
  const count = p.reports.length;
  const detail = [
    p.site?.organization,
    p.site?.stage,
    p.site?.location,
    p.tasks[0]?.title,
    count === 1 ? '1 reporte' : count + ' reportes',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div className="flex items-center gap-2 rounded-control px-2 hover:bg-raised">
      <button
        className="flex flex-1 min-w-0 gap-3 items-center py-3 text-left"
        aria-current={current || undefined}
        onClick={() => choose(p.id)}
      >
        <span
          className="grid size-10 shrink-0 place-items-center rounded-control bg-raised text-sm font-semibold"
          aria-hidden
        >
          {p.name.slice(0, 2).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <strong className="block break-words">{p.name}</strong>
          <span className="block truncate text-sm text-muted">{detail}</span>
        </span>
        {current && <Icon name="circle-check" label="Obra actual" />}
      </button>
      <button
        type="button"
        aria-label={'Favorita · ' + p.name}
        aria-pressed={favorite}
        className="grid size-11 shrink-0 place-items-center rounded-control hover:bg-canvas"
        onClick={toggle}
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          aria-hidden
          fill={favorite ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        >
          <path d="M12 3 15 9 22 10 17 15 18 22 12 18.5 6 22 7 15 2 10 9 9 Z" />
        </svg>
      </button>
    </div>
  );
}
function groups(projects: Props['projects'], query: string, favorites: string[], recent: string[]) {
  const lists = [
    { name: 'Favoritas', rows: [] as SharedProject[] },
    { name: 'Recientes', rows: [] as SharedProject[] },
    { name: 'Otras obras', rows: [] as SharedProject[] },
  ];
  for (const { project: p } of projects) {
    if (
      query &&
      !matchRanges(
        [p.name, p.site?.organization, p.site?.location, p.site?.stage, p.tasks[0]?.title].join(
          ' ',
        ),
        query,
      )
    )
      continue;
    const group = favorites.includes(p.id) ? 0 : recent.includes(p.id) ? 1 : 2;
    lists[group]!.rows.push(p);
  }
  lists[1]!.rows.sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id));
  lists[2]!.rows.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
  return lists.filter((g) => g.rows.length);
}
function displayName(current?: SharedProject) {
  return (current?.name ?? 'Nueva obra') + (current?.site?.archived ? ' · Archivada' : '');
}
function emptyMessage(query: string, archived: boolean, count: number) {
  if (query) return 'No hay coincidencias. Prueba con otro nombre.';
  if (archived) return 'No hay obras archivadas.';
  return count ? 'Todas las obras están archivadas.' : 'Crea tu primera obra para empezar.';
}
export function ProjectPicker({
  projects,
  active,
  choose,
  signOut,
  manage: action,
  restricted,
}: Props) {
  const manage = restricted ? undefined : action;
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [query, set] = useState('');
  const [visible, show] = useState(false);
  const [favorites, star] = useState(() => load('favorites'));
  const [recent, remember] = useState(() => load('recent'));
  const [warning, warn] = useState(false);
  const current = projects.find((row) => row.project.id === active)?.project;
  const [archived, filter] = useState(false);
  const [editing, edit] = useState(false);
  const currentName = displayName(current);
  const subset = projects.filter(({ project }) => !!project.site?.archived === archived);
  const results = visible ? groups(subset, query.trim(), favorites, recent) : [];
  function select(id: string) {
    dialog.current?.close();
    if (id === active) return;
    if (id !== 'new' && id !== 'local') {
      const ids = [...new Set([id, current?.id ?? '', ...recent])].filter(Boolean).slice(0, 5);
      remember(ids);
      save('recent', ids);
    }
    choose(id);
  }
  function toggle(id: string) {
    const next = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
    star(next);
    warn(!save('favorites', next));
  }
  return (
    <>
      <button
        aria-label="Obra activa"
        aria-describedby="active-project-name"
        title={currentName}
        aria-haspopup="dialog"
        className="flex min-h-11 max-w-full items-center gap-2 rounded-control px-2 font-semibold hover:bg-raised"
        onClick={() => {
          set('');
          edit(false);
          filter(!!current?.site?.archived);
          show(true);
          dialog.current?.showModal();
          search.current?.focus();
        }}
      >
        <span id="active-project-name" className="max-w-48 truncate">
          {currentName}
        </span>
        <Icon name="chevron-down" size={16} className="shrink-0" />
      </button>
      <dialog
        ref={dialog}
        onClose={() => show(false)}
        aria-label="Mis obras"
        className="fixed inset-0 m-auto w-[min(30rem,94vw)] max-h-[85dvh] overflow-hidden rounded-2xl border border-line bg-canvas text-ink shadow-lg backdrop:bg-black/30"
      >
        <div className="flex max-h-[84dvh] flex-col">
          <div className="flex items-center justify-between px-4 pt-3">
            <h2 className="text-xl font-semibold">Mis obras</h2>
            <form method="dialog">
              <button className="grid size-11 place-items-center" aria-label="Cerrar selector">
                <Icon name="x" />
              </button>
            </form>
          </div>
          {editing && current && manage ? (
            <SiteSettings
              key={current.id}
              project={current}
              others={projects.filter((r) => r.project.id !== active).map((r) => r.project.name)}
              close={() => edit(false)}
              save={(p) => {
                manage(p);
                filter(!!p.site?.archived);
                set('');
                edit(false);
              }}
            />
          ) : (
            <>
              <div className="px-4 pt-2 flex items-center gap-2 flex-wrap text-sm">
                {['Activas', 'Archivadas'].map((label, i) => (
                  <button
                    key={label}
                    aria-pressed={archived === Boolean(i)}
                    className="min-h-10 rounded-control px-3 aria-pressed:bg-ink aria-pressed:text-canvas"
                    onClick={() => filter(Boolean(i))}
                  >
                    {label}
                  </button>
                ))}
                {manage && current && (
                  <button
                    className="ml-auto min-h-10 font-medium underline"
                    onClick={() => edit(true)}
                  >
                    Editar obra actual
                  </button>
                )}
              </div>
              <label className="m-3 flex items-center gap-2 rounded-control border border-line px-3 focus-within:border-primary">
                <Icon name="search" size={18} />
                <input
                  ref={search}
                  type="search"
                  aria-label="Buscar obra"
                  placeholder="Obra, organización, ubicación o etapa"
                  value={query}
                  className="min-h-11 min-w-0 flex-1 bg-transparent text-base outline-none"
                  onChange={(e) => set(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Enter' &&
                      !e.nativeEvent.isComposing &&
                      results.length === 1 &&
                      results[0]?.rows.length === 1
                    )
                      select(results[0].rows[0]!.id);
                  }}
                />
              </label>
              {warning && <FavoriteWarning />}
              <SiteRows
                results={results}
                favorites={favorites}
                toggle={toggle}
                select={select}
                active={active}
                empty={emptyMessage(query, archived, projects.length)}
              />
              <SiteActions select={select} signOut={signOut} />
            </>
          )}
        </div>
      </dialog>
    </>
  );
}

function SiteRows({
  results,
  favorites,
  toggle,
  select,
  active,
  empty,
}: {
  results: ReturnType<typeof groups>;
  favorites: string[];
  toggle: (id: string) => void;
  select: (id: string) => void;
  active: string;
  empty: string;
}) {
  return (
    <div className="min-h-0 overflow-y-auto px-2 pb-2">
      {results.map((g) => (
        <section key={g.name}>
          <h3 className="px-2 py-1 text-sm text-muted">
            {results.length === 1 && g.name === 'Otras obras' ? 'Obras' : g.name} · {g.rows.length}
          </h3>
          {g.rows.map((p) => (
            <Site
              key={p.id}
              project={p}
              current={p.id === active}
              choose={select}
              favorite={favorites.includes(p.id)}
              toggle={() => toggle(p.id)}
            />
          ))}
        </section>
      ))}
      {!results.length && <p className="p-4 text-sm">{empty}</p>}
    </div>
  );
}

function SiteActions({ select, signOut }: { select: Props['choose']; signOut?: () => void }) {
  return (
    <div className="grid gap-1 border-t border-line px-4 py-2 text-sm">
      <button
        onClick={() => select('new')}
        className="flex min-h-11 items-center gap-2 font-semibold"
      >
        <Icon name="plus" />
        Nueva obra
      </button>
      <button onClick={() => select('local')} className="min-h-11 text-left text-muted">
        Abrir obras anteriores de este navegador
      </button>
      {signOut && (
        <button className="min-h-11 text-left font-medium" onClick={signOut}>
          Cerrar sesión
        </button>
      )}
    </div>
  );
}

function FavoriteWarning() {
  return (
    <p role="alert" className="px-4 text-sm">
      Tus favoritas solo se conservarán mientras este selector siga abierto.
    </p>
  );
}
