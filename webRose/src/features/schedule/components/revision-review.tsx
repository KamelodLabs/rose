'use client';
import { useViewOnly } from '@/shared/lib/view-mode';
import { useState, useSyncExternalStore } from 'react';
import { compareRevisions, type ActivityChange } from '../model/program-changes';
import type { WorkProgram } from '../model/program';

function subscribe(refresh: () => void) {
  window.addEventListener('storage', refresh);
  return () => window.removeEventListener('storage', refresh);
}
function getValue(id: string) {
  try {
    return localStorage.getItem(id) ?? '';
  } catch {
    return '';
  }
}
function Assignment({ id }: { id: string }) {
  const saved = useSyncExternalStore(
    subscribe,
    () => getValue(id),
    () => '',
  );
  const [message, notify] = useState('');
  const viewOnly = useViewOnly();
  if (viewOnly) return <p>Responsable · {saved || 'Sin asignar'}</p>;
  return (
    <form
      className="my-3 flex flex-wrap items-end gap-2 text-sm"
      onSubmit={(event) => {
        event.preventDefault();
        try {
          localStorage.setItem(id, String(new FormData(event.currentTarget).get('person')).trim());
          notify('Asignación guardada en este navegador.');
        } catch {
          notify('No se pudo guardar. Revisa el almacenamiento local.');
        }
      }}
    >
      <label>
        Responsable
        <input
          name="person"
          defaultValue={saved}
          maxLength={100}
          className="mt-1 block w-full rounded-control border border-control-line p-2"
          onChange={() => notify('')}
        />
      </label>
      <button className="rounded-control bg-context px-3 py-2 font-medium text-on-context">
        Guardar asignación
      </button>
      <span role="status">{message}</span>
    </form>
  );
}
function label(change: ActivityChange) {
  if (change.kind === 'added') return 'Agregada';
  if (change.kind === 'removed') return 'Retirada';
  return 'Fin: ' + (change.days > 0 ? '+' : '') + change.days + ' días';
}

export function RevisionReview({
  scope,
  current,
  previous,
}: {
  scope: string;
  current: WorkProgram;
  previous?: WorkProgram;
}) {
  const [query, search] = useState('');
  const delta = previous ? compareRevisions(previous, current) : null;
  const rows = current.activities.filter((activity) =>
    activity.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <section className="border-t border-line p-4 text-sm">
      {delta ? (
        <details className="mb-4 rounded-control bg-context p-3 text-on-context">
          <summary className="cursor-pointer font-semibold">
            Comparar con la revisión anterior · {delta.activities.length} cambios de partidas o días
            de fin
          </summary>
          <p className="mt-2">
            Duración total: {delta.endDay.from} → {delta.endDay.to} días. Se comparan días
            relativos, no fechas de calendario.
          </p>
          <ul>
            {delta.activities.map((change, i) => (
              <li key={i} className="mt-2">
                {change.name} · {label(change)}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <details>
        <summary className="cursor-pointer font-semibold">
          Actividades y responsables ({current.activities.length})
        </summary>
        <input
          type="search"
          aria-label="Buscar actividad"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Buscar actividad"
          className="my-4 w-full rounded-control border border-control-line px-3 py-2"
        />
        {rows.length === 0 ? <p>Sin coincidencias.</p> : null}
        {rows.map((row) => (
          <details key={row.id} className="border-t border-line py-3">
            <summary className="cursor-pointer">
              {row.name} · Día {row.startDay} · {row.durationDays} días
            </summary>
            <Assignment id={'duspine/crew/' + scope + '/' + row.id} />
          </details>
        ))}
      </details>
    </section>
  );
}
