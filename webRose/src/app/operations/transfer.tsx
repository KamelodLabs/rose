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
  return names.map((title) => {
    const matches = work.activities.filter((a) => normalize(a.name) === normalize(title));
    return {
      title,
      activity: matches.length === 1 ? key(matches[0]!) : '',
      ambiguous: matches.length > 1,
    };
  });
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
  return (
    <div className="studio-list">
      {items.map((item) => (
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
  const [checked, confirm] = useState(false);
  const [error, warn] = useState('');
  function save() {
    try {
      const rows = batch.rows.map((row) => {
        const activity = items.find((i) => i.title === row.task)?.activity;
        if (activity && !work.activities.some((a) => key(a) === activity))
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
      <Mapping items={items} work={work} select={select} />
      <strong>Registros nuevos · {batch.rows.length}</strong>
      <ul className="studio-list">
        {batch.rows.map((r) => (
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
          <ul className="studio-list">
            {batch.skipped.map((s, i) => (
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
  function read() {
    try {
      preview(inspect(raw, readEntries(work.id)));
      tell('');
    } catch (e) {
      tell((e as Error).message);
    }
  }
  async function load(file: File) {
    wait(true);
    try {
      if (file.size > 4000000) throw Error();
      change(await file.text());
      tell('');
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
            En la aplicación móvil, comparte el paquete de obra. Pega aquí el contenido o abre un
            archivo JSON para revisar antes de guardar.
          </p>
          <input
            type="file"
            disabled={busy}
            aria-label="Abrir JSON"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void load(file);
              e.target.value = '';
            }}
          />
          <label className="block">
            Paquete JSON
            <textarea
              disabled={busy}
              rows={4}
              value={raw}
              onChange={(e) => {
                change(e.target.value);
                tell('');
              }}
            />
          </label>
          <button disabled={!raw.trim() || busy} onClick={read}>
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
