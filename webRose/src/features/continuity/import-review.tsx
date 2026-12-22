import { displayDate } from '@/shared/continuity/display';
import { start } from '@/shared/continuity/calendar';
import { usePage } from './window';
import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import type { Activity } from '@/shared/continuity/project';
import { reviseDates } from './plan';

function prepare(rows: Activity[], tasks: Activity[], excluded: Set<string>) {
  const names = new Set(tasks.map((t) => t.title.trim().toLowerCase()));
  const duplicate = new Set<string>();
  const selected = rows.filter((t) => {
    const key = t.title.trim().toLowerCase();
    if (names.has(key)) duplicate.add(t.id);
    names.add(key);
    return !duplicate.has(t.id) && !excluded.has(t.id);
  });
  const ids = new Set(selected.map((t) => t.id));
  const missing = selected.find((t) => t.after?.some((id) => !ids.has(id)));
  if (missing)
    return {
      duplicate,
      selected,
      error: 'Falta una predecesora de ' + missing.title + '. Inclúyela o desmarca esta actividad.',
    };
  try {
    const planned = selected.length ? reviseDates(selected, selected[0]!) : [];
    return { duplicate, selected: planned };
  } catch (e) {
    return { duplicate, selected, error: (e as Error).message };
  }
}
type Props = {
  codes?: Map<string, string>;
  acknowledge?: boolean;
  rows: Activity[];
  tasks: Activity[];
  apply: (rows: Activity[]) => void;
  cancel: () => void;
};
function previewDate(row: Activity) {
  if (!row.due) return 'Sin fecha';
  if (row.milestone) return 'Hito · ' + displayDate(row.due);
  try {
    return row.duration && row.duration > 1
      ? displayDate(start(row)) + ' – ' + displayDate(row.due)
      : displayDate(row.due);
  } catch {
    return 'Revisa las fechas';
  }
}
function ImportLine({
  row,
  code,
  duplicate,
  due,
  toggle,
  rename,
}: {
  row: Activity;
  code?: string;
  duplicate: boolean;
  due?: string;
  toggle: () => void;
  rename: (name: string) => void;
}) {
  const [editing, edit] = useState(false);
  const [name, write] = useState(row.title);
  const changed = due !== undefined && due !== row.due;
  return (
    <div className="flex min-h-12 items-center gap-2 border-b border-line py-2">
      <input
        type="checkbox"
        aria-label={'Importar ' + row.title}
        disabled={duplicate}
        checked={due !== undefined}
        onChange={toggle}
      />
      <div className="grid flex-1 min-w-0 gap-1 wrap-anywhere">
        {editing ? (
          <input
            className="min-w-0 rounded-control border border-line p-2"
            aria-label="Nombre para importar"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Enter' && name.trim()) {
                e.preventDefault();
                rename(name.trim());
                edit(false);
              }
            }}
            onBlur={() => {
              if (name.trim()) rename(name.trim());
            }}
            value={name}
            onChange={(e) => write(e.target.value)}
          />
        ) : (
          <strong>{row.title}</strong>
        )}
        <small className="text-muted">
          {code && 'ID ' + code + ' · '}
          {previewDate(row)}
          {changed && ' → ' + displayDate(due) + ' por dependencia'}
        </small>
        {duplicate && <small>Nombre repetido · se omite</small>}
      </div>
      <Button
        size="sm"
        variant="ghost"
        disabled={editing && !name.trim()}
        onClick={() => {
          if (editing) rename(name.trim());
          edit(!editing);
        }}
      >
        {editing ? 'Guardar' : 'Renombrar'}
      </Button>
    </div>
  );
}
export function ImportReview({ rows: original, tasks, apply, cancel, acknowledge, codes }: Props) {
  const [names, change] = useState<Record<string, string>>({});
  const rows = original.map((row) => ({ ...row, title: names[row.id] ?? row.title }));

  const [accepted, accept] = useState(false);
  const [query, search] = useState('');
  const page = usePage(
    rows.filter((r) => r.title.toLowerCase().includes(query.trim().toLowerCase())),
    'Resultados de importación',
    query,
  );

  const [excluded, set] = useState(new Set<string>());
  const { duplicate, selected, error } = prepare(rows, tasks, excluded);
  const dates = new Map(selected.map((t) => [t.id, t.due]));
  function toggle(id: string) {
    const next = new Set(excluded);
    if (!next.delete(id)) next.add(id);
    set(next);
  }
  return (
    <>
      <div className="flex justify-between text-sm">
        <strong>
          {selected.length} de {rows.length}
        </strong>
        <button
          type="button"
          onClick={() => set(excluded.size ? new Set() : new Set(rows.map((t) => t.id)))}
        >
          {excluded.size ? 'Seleccionar todas' : 'Desmarcar todas'}
        </button>
      </div>
      {rows.length > 8 && (
        <input
          type="search"
          placeholder="Buscar actividad"
          aria-label="Buscar actividad para importar"
          className="min-w-0 rounded-control border border-line p-2 text-sm"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      )}
      {page.controls}
      <div className="max-h-56 overflow-auto text-sm">
        {!page.items.length && <p>Sin coincidencias.</p>}
        {page.items.map((t) => (
          <ImportLine
            key={t.id}
            row={t}
            code={codes?.get(t.id)}
            duplicate={duplicate.has(t.id)}
            due={dates.get(t.id)}
            toggle={() => toggle(t.id)}
            rename={(title) => change({ ...names, [t.id]: title })}
          />
        ))}
      </div>
      <div className="sticky bottom-0 grid gap-2 border-t border-line bg-canvas py-2">
        {error && (
          <p role="alert" className="text-sm">
            {error}
          </p>
        )}
        {acknowledge && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={accepted} onChange={(e) => accept(e.target.checked)} />
            Importar sin los datos omitidos
          </label>
        )}

        <Button
          disabled={!!error || !selected.length || (!!acknowledge && !accepted)}
          onClick={() => apply(selected)}
        >
          Agregar {selected.length} {selected.length === 1 ? 'actividad' : 'actividades'}
        </Button>
        <Button variant="ghost" onClick={cancel}>
          Cancelar importación
        </Button>
      </div>
    </>
  );
}
