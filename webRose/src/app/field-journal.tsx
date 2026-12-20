'use client';
import { useLocalPlan } from './operations/local-plan';
import { WriteScope, useTeam } from './operations/team';
import { fieldMeasure } from '@/shared/lib/record-labels';
import { Transfer } from './operations/transfer';
import Link from 'next/link';
import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { useEntries } from './desk';
import { appendEntry, toggleAlert, type Entry, type Workspace, type RecordEntry } from './journal';

type Props = { target?: string; work: Workspace; type: Entry['type'] };
const control =
  'block mt-1.5 w-full rounded-control border border-control-line bg-surface p-3 text-base text-ink focus:outline-focus';
const panel = 'rounded-container border border-line bg-surface p-5';
const unavailable =
  'No se pudo guardar. Revisa el espacio disponible y los permisos del navegador.';
const subscribe = () => () => {};
function readDraft(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function useDraft(key: string) {
  const raw = useSyncExternalStore(
    subscribe,
    () => readDraft(key),
    () => null,
  );
  const [draft, update] = useState<Record<string, string>>();
  function write(next: Record<string, string>) {
    update(next);
    localStorage.setItem(key, JSON.stringify(next));
  }
  try {
    return { values: draft ?? (JSON.parse(raw ?? 'null') || {}), write };
  } catch {
    return { values: {}, write };
  }
}
function activityId(row?: Workspace['activities'][number]) {
  return row ? JSON.stringify([row.program, row.name]) : '';
}
function clean(text?: string) {
  return String(text ?? '').trim();
}
function draftKey(work: Workspace, type: string, target?: string) {
  return 'duspine/draft/' + work.id + '/' + type + (target ? '/' + target : '');
}
function SelectedActivity({ row }: { row?: Workspace['activities'][number] }) {
  return (
    <p className="break-words text-sm text-muted" id="active-front">
      {row ? row.name + ' · ' + row.program : ''}
    </p>
  );
}
const resources = ['Cantidad ejecutada', 'Personal', 'Materiales', 'Equipos', 'Bloqueos'];
function extras(values: Record<string, string>) {
  return resources
    .filter((key) => clean(values[key]))
    .map((key) => key + ': ' + clean(values[key]));
}
function useProgress(id: string, activity: string, draft?: string) {
  const last = useEntries(id).find(
    (entry) => entry.activity === activity && entry.progress !== undefined,
  );
  return String(draft ?? last?.progress ?? '');
}
function Editor({ work, type, target, close }: Props & { close: () => void }) {
  const field = type === 'campo';
  const { values, write } = useDraft(draftKey(work, type, target));
  const [message, notify] = useState('');
  const selected = pick(work, values.activity, target);
  const progress = useProgress(work.id, activityId(selected), values.progress);
  function pick(work: Workspace, requested?: string, preferred?: string) {
    return (
      work.activities.find(
        (row) => JSON.stringify([row.program, row.name]) === (requested || preferred),
      ) ??
      (requested ? undefined : (work.activities.find((row) => row.underWay) ?? work.activities[0]))
    );
  }
  function input(name: string, fallback = '') {
    return {
      name,
      value: String(values[name] ?? fallback),
      onChange: (event: { target: { value: string } }) => {
        try {
          const next = { ...values, [name]: event.target.value };
          if (name === 'activity') delete next.progress;
          write(next);
          notify('Borrador local guardado.');
        } catch {
          notify(unavailable);
        }
      },
    };
  }
  function save(event: FormEvent) {
    event.preventDefault();
    const title = field && selected ? selected.name : clean(values.title);
    const body = clean(values.body);
    if (!title || !body) return notify('Completa el título y el detalle.');
    const entry: Entry = { title, body, type };
    if (field) {
      entry.body = [body, ...extras(values)].join('\n');
      entry.progress = Number(progress);
      if (selected) entry.activity = JSON.stringify([selected.program, selected.name]);
    } else entry.level = values.level ?? 'Normal';
    try {
      appendEntry(work.id, entry);
    } catch {
      return notify(unavailable);
    }
    try {
      write({});
      close();
    } catch {
      notify('Registro guardado. No se pudo limpiar el borrador.');
    }
  }
  return (
    <form className={panel + ' space-y-4 text-sm'} onSubmit={save}>
      <h2 className="font-display text-xl font-semibold">
        {field ? 'Registrar avance' : 'Nueva alerta'}
      </h2>
      {field && work.activities.length > 0 ? (
        <label className="block">
          Actividad
          <select
            aria-describedby="active-front"
            className={control}
            required
            {...input('activity', activityId(selected))}
          >
            {!selected ? (
              <option value={values.activity} disabled>
                Selecciona otra actividad
              </option>
            ) : null}
            {work.activities.map(({ program, name }, i) => (
              <option key={i} value={JSON.stringify([program, name])}>
                {name} · {program}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <label className="block">
          Título
          <input required maxLength={120} className={control} {...input('title')} />
        </label>
      )}
      {field ? <SelectedActivity row={selected} /> : null}
      {field ? (
        <label className="block">
          Avance acumulado (%)
          <input
            type="number"
            min={0}
            max={100}
            step={0.1}
            required
            className={control}
            {...input('progress', progress)}
          />
        </label>
      ) : (
        <label className="block">
          Prioridad
          <select className={control} {...input('level', 'Normal')}>
            <option>Normal</option>
            <option>Alta</option>
            <option>Crítica</option>
          </select>
        </label>
      )}
      <label className="block">
        {field ? 'Observaciones' : 'Mensaje'}
        <textarea className={control} required rows={4} maxLength={1800} {...input('body')} />
      </label>
      <details hidden={!field}>
        <summary className="cursor-pointer py-2 font-semibold">Cantidades y recursos</summary>
        {resources.map((key) => (
          <label className="my-2 block" key={key}>
            {key}
            <input maxLength={160} className={control} {...input(key)} />
          </label>
        ))}
      </details>
      <button className="w-full rounded-control bg-primary p-3 font-semibold text-on-primary hover:bg-primary-hover">
        {field ? 'Guardar avance' : 'Guardar alerta'}
      </button>
      <p className="text-xs text-muted" role="status">
        {message || 'Solo en este navegador. No se envían notificaciones externas.'}
      </p>
    </form>
  );
}

function Row({ record, id }: { record: RecordEntry; id: string }) {
  const [error, notify] = useState('');
  const { canEdit } = useTeam(id);
  const alert = record.type === 'alerta';
  return (
    <li id={record.id} className="space-y-2 border-b border-line py-5 last:border-0">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <time dateTime={record.at}>{new Date(record.at).toLocaleString('es-MX')}</time>
        <strong className="rounded-control bg-context px-2 py-1 text-on-context">
          {alert
            ? record.level + ' · ' + (record.closed ? 'Resuelta' : 'Activa')
            : fieldMeasure(record.progress)}
        </strong>
      </div>
      <h3 className="font-medium break-words">{record.title}</h3>
      <p className="text-sm whitespace-pre-wrap text-muted break-words">{record.body}</p>
      {record.control ? (
        <Link href={'/resumen?vista=control#' + record.id} className="text-primary underline">
          Ver seguimiento
        </Link>
      ) : alert ? (
        <button
          disabled={!canEdit}
          className="py-2 text-sm font-semibold text-primary underline"
          onClick={() => {
            try {
              toggleAlert(id, record.id);
              notify('');
            } catch {
              notify(unavailable);
            }
          }}
        >
          {record.closed ? 'Reabrir' : 'Resolver'}
        </button>
      ) : null}
      {error ? <p role="alert">{error}</p> : null}
    </li>
  );
}
function FieldNav({ work, field, canEdit }: { work: Workspace; field: boolean; canEdit: boolean }) {
  return (
    <nav className="flex gap-x-5 gap-y-2 flex-wrap text-sm text-primary font-medium">
      <Link className="py-2" href={field ? '/evidencia' : '/campo'}>
        {field ? (canEdit ? 'Documentar incidencia' : 'Consultar incidencias') : 'Abrir campo'}
      </Link>
      <Link className="py-2" href="/resumen?vista=control">
        Inspecciones y acuerdos
      </Link>
      {field && canEdit && (
        <details className="py-2">
          <summary className="cursor-pointer">Importar del móvil</summary>
          <Transfer work={work} />
        </details>
      )}
    </nav>
  );
}
function FieldTools({
  work,
  field,
  canEdit,
  editing,
  toggle,
}: {
  work: Workspace;
  field: boolean;
  canEdit: boolean;
  editing: boolean;
  toggle: (value: boolean) => void;
}) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">
          {field ? 'Bitácora de campo' : 'Alertas'} · {work.name}
        </h1>
        {canEdit && (
          <button
            aria-expanded={editing}
            className="rounded-control px-4 py-3 font-semibold bg-primary text-on-primary"
            onClick={() => toggle(!editing)}
          >
            {editing ? 'Cerrar captura' : field ? 'Registrar avance' : 'Nueva alerta'}
          </button>
        )}
      </div>
      {!canEdit && (
        <p className="text-sm text-muted">
          Solo lectura · Tu rol de Consulta permite revisar registros, pero no crearlos ni importar
          archivos.
        </p>
      )}
      <FieldNav work={work} field={field} canEdit={canEdit} />
    </>
  );
}
function useJournalSearch(work: Workspace, target: string | undefined, canEdit: boolean) {
  const targetName = work.activities.find((row) => activityId(row) === target)?.name;
  const [search, setFilter] = useState<string>();
  const filter = search ?? ((!canEdit && targetName) || '');
  return { filter, setFilter };
}
export function Journal({ work: source, type, target }: Props) {
  const work = useLocalPlan(source);
  const { canEdit } = useTeam(work.id);
  const { filter, setFilter } = useJournalSearch(work, target, canEdit);
  const [pending, onlyPending] = useState(false);
  const records = useEntries(work.id).filter((r) => r.type === type);
  const shown = records.filter(
    (r) =>
      (!pending || !r.closed) &&
      (r.title + ' ' + r.body).toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const field = type === 'campo';
  const [active, toggle] = useState<boolean>();
  const editing = canEdit && (active ?? (!!target || !records.length));
  return (
    <section className="space-y-5">
      <FieldTools work={work} field={field} canEdit={canEdit} editing={editing} toggle={toggle} />
      <div className={editing ? 'grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]' : ''}>
        {editing && (
          <div className="xl:order-last">
            <WriteScope id={work.id}>
              <Editor
                key={target}
                target={target}
                work={work}
                type={type}
                close={() => toggle(false)}
              />
            </WriteScope>
          </div>
        )}
        <section className={panel}>
          <div className="station-tools">
            <h2 className="font-display text-xl font-semibold">Historial · {shown.length}</h2>
            {field && (
              <Link className="text-sm text-primary underline" href="/programa">
                Ver programa
              </Link>
            )}
          </div>
          <input
            type="search"
            aria-label="Buscar registros"
            className={control}
            value={filter}
            placeholder="Buscar por título o detalle"
            onChange={(e) => setFilter(e.target.value)}
          />
          {!field ? (
            <label className="mt-3 block text-sm">
              <input
                type="checkbox"
                checked={pending}
                onChange={(e) => onlyPending(e.target.checked)}
              />{' '}
              Solo activas
            </label>
          ) : null}
          {!shown.length ? (
            <p className="my-5 text-sm text-muted">
              {records.length
                ? 'No se encontraron resultados.'
                : 'El primer registro aparecerá aquí.'}
            </p>
          ) : null}
          <ul>
            {shown.map((record) => (
              <Row key={record.id} record={record} id={work.id} />
            ))}
          </ul>
          <Link href="/resumen" className="text-sm font-semibold text-primary underline">
            Consultar resumen y reporte
          </Link>
        </section>
      </div>
    </section>
  );
}
export function AlertLink({ id, badge = false }: { id: string; badge?: boolean }) {
  const count = useEntries(id).filter((r) => r.type === 'alerta' && !r.closed).length;
  if (!count) return null;
  if (badge)
    return count ? (
      <span className="rounded-full bg-primary px-1 text-xs text-on-primary">{count}</span>
    ) : null;
  return (
    <Link className="whitespace-nowrap p-2 text-sm font-medium text-primary" href="/alertas">
      Alertas · {count}
    </Link>
  );
}
