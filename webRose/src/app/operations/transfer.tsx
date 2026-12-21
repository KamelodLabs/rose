'use client';
import Link from 'next/link';
import { useState } from 'react';
import { readEntries, type Workspace } from '../journal';
import { inspect, commitBatch } from './handoff';
import { useTeam } from './team';

type Batch = ReturnType<typeof inspect>;
type Choice = { title: string; activity: string; ambiguous: boolean };
const normalize = (text: string) => text.trim().toLowerCase();
const key = (a: Workspace['activities'][number]) => JSON.stringify([a.program, a.name]);
function choices(batch: Batch, work: Workspace) {
  const names = Array.from(new Set(batch.rows.map((row) => row.task)));
  const byTitle = new Map<string, string>();
  for (const activity of work.activities) {
    const name = normalize(activity.name);
    byTitle.set(name, byTitle.has(name) ? '' : key(activity));
  }
  return names.map((title) => {
    const match = byTitle.get(normalize(title));
    return {
      title,
      activity: match ?? '',
      ambiguous: match === '',
    };
  });
}
function useWindowedList<T>(list: T[], size: number) {
  const [start, move] = useState(0);
  const end = Math.min(list.length, start + size);
  return {
    rows: list.slice(start, end),
    controls: list.length > size && (
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={!start} onClick={() => move(start - size)}>
          Anterior
        </button>
        <span aria-live="polite">
          {start + 1}–{end} de {list.length}
        </span>
        <button disabled={end === list.length} onClick={() => move(end)}>
          Siguiente
        </button>
      </div>
    ),
  };
}
function Mapping({
  items,
  work,
  select,
}: {
  items: Choice[];
  work: Workspace;
  select: (rows: Choice[]) => void;
}) {
  const page = useWindowedList(items, work.activities.length > 300 ? 1 : 10);
  return (
    <div className="studio-list">
      {page.controls}
      {page.rows.map((item) => (
        <label className="my-2 block" key={item.title}>
          {item.title}
          <select
            value={item.activity}
            onChange={(e) =>
              select(
                items.map((row) => (row === item ? { ...row, activity: e.target.value } : row)),
              )
            }
          >
            <option value="">
              {item.ambiguous ? 'Varias coincidencias · sin vincular' : 'Bitácora general'}
            </option>
            {work.activities.map((a) => (
              <option key={key(a)} value={key(a)}>
                {a.name} · {a.program}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
type Props = { batch: Batch; work: Workspace; finish: (count: number) => void; cancel: () => void };
function Review({ batch, work, finish, cancel }: Props) {
  const [items, select] = useState(() => choices(batch, work));
  const page = useWindowedList(batch.rows, 20);
  const omitted = useWindowedList(batch.skipped, 20);
  const [checked, confirm] = useState(false);
  const [error, warn] = useState('');
  function save() {
    try {
      const targets = new Map(items.map((i) => [i.title, i.activity]));
      const valid = new Set(work.activities.map(key));
      const rows = batch.rows.map((row) => {
        const activity = targets.get(row.task);
        if (activity && !valid.has(activity))
          throw Error('Cambió el programa. Revisa el paquete de nuevo.');
        return { ...row, activity: activity || undefined };
      });
      commitBatch(work.id, rows);
      finish(rows.length);
    } catch (e) {
      warn(e instanceof Error ? e.message : 'No fue posible guardar el paquete.');
    }
  }
  return (
    <section className="space-y-3">
      <strong>
        {batch.project} → {work.name}
      </strong>
      {normalize(batch.project) !== normalize(work.name) && (
        <p role="alert">Las obras tienen nombres diferentes. Verifica el destino.</p>
      )}
      <p>
        Cada incidencia o evidencia cuenta como un registro, no como avance porcentual. Solo se
        importan los nombres de los adjuntos.
      </p>
      {work.activities.length ? (
        <Mapping items={items} work={work} select={select} />
      ) : (
        <p>
          Los registros se agregarán a la bitácora general porque esta obra aún no tiene
          actividades.
        </p>
      )}
      <strong>Registros nuevos · {batch.rows.length}</strong>
      {page.controls}
      <ul className="studio-list">
        {page.rows.map((r) => (
          <li key={r.sourceKey}>
            <strong>{r.title}</strong>
            <p className="whitespace-pre-wrap">
              {r.at && new Date(r.at).toLocaleString('es-MX')} {r.body}
            </p>
          </li>
        ))}
      </ul>
      {batch.skipped.length > 0 && (
        <details open>
          <summary>Omitidos sin sobrescribir · {batch.skipped.length}</summary>
          {omitted.controls}
          <ul className="studio-list">
            {omitted.rows.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </details>
      )}
      {batch.rows.length > 0 && (
        <>
          <label className="block">
            <input type="checkbox" checked={checked} onChange={(e) => confirm(e.target.checked)} />
            Agregar a la bitácora de {work.name}
          </label>
          <button data-primary="" disabled={!checked} onClick={save}>
            Confirmar importación
          </button>
        </>
      )}
      <button onClick={cancel}>Volver al paquete</button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
export function Transfer({ work }: { work: Workspace }) {
  const { canEdit } = useTeam(work.id);
  const [raw, change] = useState('');
  const [batch, preview] = useState<Batch>();
  const [message, tell] = useState('');
  const [busy, wait] = useState(false);
  function read(content: string) {
    try {
      preview(inspect(content, readEntries(work.id)));
      tell('');
    } catch (e) {
      tell((e as Error).message);
    }
  }
  async function load(file: File) {
    wait(true);
    try {
      if (file.size > 4000000) throw Error();
      const value = await file.text();
      change(value);
      read(value);
    } catch {
      change('');
      tell('No se pudo leer el archivo. Selecciona un JSON de hasta 4 MB.');
    } finally {
      wait(false);
    }
  }
  if (!canEdit) return <p>Solo lectura · La importación requiere permisos de campo.</p>;
  return (
    <div className="operations space-y-3">
      {batch ? (
        <Review
          work={work}
          batch={batch}
          cancel={() => preview(undefined)}
          finish={(count) => {
            preview(undefined);
            change('');
            tell('Registros agregados: ' + count + '. No se modificó el programa.');
          }}
        />
      ) : (
        <>
          <p>
            Desde Drive en el móvil, elige Exportar bitácora. Revisa cada parte por separado antes
            de guardarla en {work.name}. Las obras vinculadas se actualizan automáticamente.
          </p>
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-control border border-line px-3 text-sm font-medium focus-within:outline-2">
            {busy ? 'Leyendo copia…' : 'Abrir archivo de bitácora'}
            <input
              className="sr-only"
              type="file"
              disabled={busy}
              aria-label="Abrir archivo de bitácora"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void load(file);
                e.target.value = '';
              }}
            />
          </label>
          <label className="block">
            Pegar contenido de la copia
            <textarea
              aria-label="Pegar contenido de la copia"
              placeholder="Pega una parte completa"
              disabled={busy}
              rows={3}
              value={raw}
              onChange={(e) => {
                change(e.target.value);
                tell('');
              }}
            />
          </label>
          <button disabled={!raw.trim() || busy} onClick={() => read(raw)}>
            Revisar paquete
          </button>
        </>
      )}
      <p role="status">{message}</p>
      <Link className="block" href="/campo">
        Consultar bitácora
      </Link>
    </div>
  );
}
