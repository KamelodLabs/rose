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
  rows: Activity[];
  tasks: Activity[];
  apply: (rows: Activity[]) => void;
  cancel: () => void;
};
export function ImportReview({ rows, tasks, apply, cancel }: Props) {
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
      <div className="max-h-56 overflow-auto text-sm">
        {rows.map((t) => (
          <label key={t.id} className="flex min-h-12 items-center gap-2 border-b border-line py-2">
            <input
              type="checkbox"
              aria-label={'Importar ' + t.title}
              disabled={duplicate.has(t.id)}
              checked={dates.has(t.id)}
              onChange={() => toggle(t.id)}
            />
            <span>
              {t.title}
              <small className="block text-muted">
                {duplicate.has(t.id) ? 'Nombre repetido · se omite' : t.due}
                {dates.has(t.id) &&
                  dates.get(t.id) !== t.due &&
                  ' → ' + dates.get(t.id) + ' por dependencia'}
              </small>
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm">
          {error}
        </p>
      )}
      <Button disabled={!!error || !selected.length} onClick={() => apply(selected)}>
        Agregar {selected.length} {selected.length === 1 ? 'actividad' : 'actividades'}
      </Button>
      <Button variant="ghost" onClick={cancel}>
        Cancelar importación
      </Button>
    </>
  );
}
