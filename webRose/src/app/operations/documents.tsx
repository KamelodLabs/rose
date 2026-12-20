'use client';
import { useLocalPlan } from './local-plan';
import { useEffect, useState } from 'react';
import { WriteScope, useTeam } from './team';
import Link from 'next/link';
import { date, text } from './shelf';
import type { Workspace } from '../journal';
import { annotate, listDocuments, preview, storeFiles, type DocumentRecord } from './vault';

const failure =
  'No se pudo acceder al archivo. Revisa los permisos y el espacio local antes de reintentar.';
function Preview({ file }: { file: File }) {
  const mode = preview(file.name);
  const [src, set] = useState('');
  useEffect(() => {
    let alive = true;
    const url = URL.createObjectURL(
      file.slice(0, file.size, mode === 'pdf' ? 'application/pdf' : 'application/octet-stream'),
    );
    if (mode === 'text')
      file
        .slice(0, 24000)
        .text()
        .then((t) => {
          if (alive) set(t);
        })
        .catch(() => {
          if (alive) set(failure);
        });
    else
      Promise.resolve().then(() => {
        if (alive) set(url);
      });
    return () => {
      alive = false;
      URL.revokeObjectURL(url);
    };
  }, [file, mode]);
  if (mode === 'stored')
    return <p>Original almacenado. Sin visor ni interpretación para este formato.</p>;
  if (!src) return <p>Sin contenido visible.</p>;
  if (mode === 'text')
    return (
      <>
        <p>Vista de texto · hasta 24 KB. Sin interpretar.</p>
        <pre className="max-h-72 overflow-auto bg-raised p-3 text-xs">{src}</pre>
      </>
    );
  if (mode === 'pdf') return <iframe title={file.name} src={src} className="h-96 w-full" />;
  if (mode === 'image')
    return (
      <div
        role="img"
        aria-label={file.name}
        className="h-72 bg-contain bg-center bg-no-repeat"
        style={{ backgroundImage: 'url(' + src + ')' }}
      />
    );
  if (mode === 'audio') return <audio controls src={src} className="w-full" />;
  return (
    <video controls src={src} className="max-h-80 w-full">
      <track kind="captions" />
    </video>
  );
}
function download(file: File) {
  const a = document.createElement('a');
  a.download = file.name;
  a.href = URL.createObjectURL(file);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
type Viewer = { doc: DocumentRecord; work: Workspace; reload: () => void };
function Viewer({ doc, work, reload }: Viewer) {
  const [error, tell] = useState('');
  return (
    <article>
      <h2>{doc.file.name}</h2>
      <p>
        {doc.folder} · v{doc.version} · {date(doc.at)} · {doc.file.size.toLocaleString('es-MX')}{' '}
        bytes
      </p>
      <Preview file={doc.file} />
      <button onClick={() => download(doc.file)}>Descargar original</button>
      {/\.xlsx$/i.test(doc.file.name) && (
        <p>
          <Link href="/programa">Importar el original en Programa</Link> para revisar actividades y
          fechas.
        </p>
      )}
      <WriteScope id={work.id}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
              await annotate(doc, text(f, 'note'), text(f, 'activity'));
              tell('Referencias guardadas.');
              reload();
            } catch {
              tell(failure);
            }
          }}
        >
          <label>
            Actividad
            <select name="activity" defaultValue={doc.activity}>
              <option value="">General</option>
              {work.activities.map((a, i) => (
                <option key={i}>
                  {a.name} · {a.program}
                </option>
              ))}
            </select>
          </label>
          <label>
            Anotaciones
            <textarea name="note" defaultValue={doc.note} maxLength={4000} rows={4} />
          </label>
          <button>Guardar referencias</button>
          <p role="status">{error}</p>
        </form>
      </WriteScope>
    </article>
  );
}
export function Documents({ work: source, target }: { work: Workspace; target?: string }) {
  const work = useLocalPlan(source);
  const { canEdit } = useTeam(work.id);
  const [files, set] = useState<DocumentRecord[]>([]);
  const [selected, pick] = useState(target);
  const [folder, choose] = useState('General');
  const [query, search] = useState('');
  const [message, tell] = useState('');
  const [revision, refresh] = useState(0);
  const reload = () => refresh((v) => v + 1);
  useEffect(() => {
    let active = true;
    listDocuments(work.id)
      .then((rows) => {
        if (active) set(rows);
      })
      .catch(() => {
        if (active) tell(failure);
      });
    return () => {
      active = false;
    };
  }, [work.id, revision]);
  async function add(batch: File[]) {
    if (!canEdit || !batch.length) return;
    try {
      const rows = await storeFiles(work.id, batch, folder.trim() || 'General');
      tell('Originales guardados: ' + rows.length);
      pick(rows[0]?.id);
      search('');
      reload();
    } catch {
      tell(failure);
    }
  }
  const current = files.find((row) => row.id === selected);
  const shown = files.filter((row) =>
    [row.folder, row.file.name, row.note, row.activity]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
      <article>
        <h2>Archivos · {files.length}</h2>
        {canEdit ? (
          <>
            <label>
              Carpeta de destino
              <input
                list="folders"
                value={folder}
                onChange={(e) => choose(e.target.value)}
                maxLength={100}
              />
            </label>
            <datalist id="folders">
              {Array.from(new Set(files.map((d) => d.folder))).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </datalist>
            <label
              className="block rounded-container border border-dashed border-control-line p-4"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void add(Array.from(e.dataTransfer.files));
              }}
            >
              Arrastra o selecciona archivos
              <input
                disabled={!canEdit}
                type="file"
                multiple
                onChange={(e) => {
                  void add(Array.from(e.target.files ?? []));
                  e.target.value = '';
                }}
              />
            </label>
            <p>El mismo nombre en la misma carpeta crea una versión. Solo en este navegador.</p>
          </>
        ) : (
          <p>Solo lectura · Busca archivos y descarga los originales disponibles.</p>
        )}
        <p role="status">{message}</p>
        <input
          type="search"
          aria-label="Buscar archivos"
          placeholder="Carpeta, actividad o archivo"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <div className="max-h-96 space-y-2 overflow-auto">
          {shown.map((row) => (
            <button
              key={row.id}
              className="block w-full text-left"
              aria-pressed={row === current}
              onClick={() => pick(row.id)}
            >
              {row.file.name}
              <span className="block text-xs text-muted">
                {row.folder} · v{row.version}
              </span>
            </button>
          ))}
        </div>
      </article>
      {current ? (
        <Viewer key={current.id} doc={current} work={work} reload={reload} />
      ) : (
        <article>
          <h2>Vista previa</h2>
          <p>
            Selecciona un archivo para consultar su versión, relacionarlo con una actividad y anotar
            observaciones.
          </p>
        </article>
      )}
    </div>
  );
}
