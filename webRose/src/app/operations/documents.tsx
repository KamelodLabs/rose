'use client';
import { useLocalPlan } from './local-plan';
import { useEffect, useState } from 'react';
import { WriteScope, useTeam } from './team';
import Link from 'next/link';
import { date, text, useShelf } from './shelf';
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
      <details className="station-panel">
        <summary>Actividad y anotaciones</summary>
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
      </details>
    </article>
  );
}
type FoldersProps = {
  id: string;
  files: DocumentRecord[];
  folder: string;
  open: (folder: string) => void;
  editable: boolean;
};
function Folders({ id, files, folder, open, editable }: FoldersProps) {
  const { data, write, feedback } = useShelf<string[]>('folders/' + id, []);
  const [creating, toggle] = useState(false);
  const [error, warn] = useState('');
  const folders = Array.from(
    new Set(['General', ...data, ...files.map((file) => file.folder)]),
  ).sort((a, b) => a.localeCompare(b));
  function create(name: string) {
    if (!name || folders.some((f) => f.toLowerCase() === name.toLowerCase()))
      return warn('Escribe un nombre de carpeta único.');
    if (write([...data, name])) {
      open(name);
      toggle(false);
      warn('');
    }
  }
  return (
    <div>
      <div className="station-tools">
        <h2>Carpetas</h2>
        {editable && (
          <button aria-expanded={creating} onClick={() => toggle(!creating)}>
            {creating ? 'Cancelar' : 'Nueva carpeta'}
          </button>
        )}
      </div>
      {creating && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            create(text(new FormData(event.currentTarget), 'name'));
          }}
        >
          <label>
            Nombre de carpeta
            <input required maxLength={100} name="name" />
          </label>
          <button data-primary="">Crear carpeta</button>
          <p role="status">{error || feedback}</p>
        </form>
      )}
      <nav aria-label="Carpetas" className="flex flex-wrap gap-2 mt-4">
        {['', ...folders].map((name) => (
          <button key={name} aria-pressed={folder === name} onClick={() => open(name)}>
            {name || 'Todos los archivos'}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Upload({ folder, add }: { folder: string; add: (batch: File[]) => Promise<void> }) {
  const [dragging, hover] = useState(false);
  return (
    <label
      className={
        'block rounded-container cursor-pointer border border-dashed p-4 focus-within:outline-2 ' +
        (dragging ? 'bg-context border-primary' : 'border-control-line')
      }
      onDragOver={(e) => {
        e.preventDefault();
        hover(true);
      }}
      onDragLeave={() => hover(false)}
      onDrop={(e) => {
        e.preventDefault();
        hover(false);
        void add(Array.from(e.dataTransfer.files));
      }}
    >
      <strong className="block text-primary">Arrastra o selecciona archivos</strong>
      Destino: {folder || 'General'} · Los nombres repetidos crean versiones en este navegador.
      <input
        className="vault-file sr-only"
        type="file"
        multiple
        onChange={(e) => {
          void add(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
    </label>
  );
}

function FileRow({
  row,
  current,
  pick,
}: {
  row: DocumentRecord;
  current?: DocumentRecord;
  pick: (id: string) => void;
}) {
  const ext = row.file.name.split('.').at(-1)?.slice(0, 5).toUpperCase();
  return (
    <div className="flex items-center gap-2 border-t border-line py-2">
      <button
        className="flex grow items-center text-left gap-3 min-w-0"
        aria-pressed={row === current}
        onClick={() => pick(row.id)}
      >
        <span className="text-xs text-primary font-mono">{ext}</span>
        <span>
          {row.file.name}
          <span className="block text-xs text-muted">
            {row.folder} · v{row.version}
          </span>
        </span>
      </button>
      <details className="relative">
        <summary className="px-3 list-none" aria-label={'Acciones para ' + row.file.name}>
          •••
        </summary>
        <div className="absolute z-10 top-0 right-full p-2 bg-surface rounded-container border border-line w-44 grid gap-2">
          <button
            onClick={(e) => {
              pick(row.id);
              e.currentTarget.closest('details')?.removeAttribute('open');
            }}
          >
            Vista previa
          </button>
          <button onClick={() => download(row.file)}>Descargar</button>
        </div>
      </details>
    </div>
  );
}
export function Documents({ work: source, target }: { work: Workspace; target?: string }) {
  const work = useLocalPlan(source);
  const { canEdit } = useTeam(work.id);
  const [files, set] = useState<DocumentRecord[]>([]);
  const [selected, pick] = useState(target);
  const [folder, choose] = useState('');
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
  const shown = files.filter(
    (row) =>
      (!folder || row.folder === folder) &&
      [row.folder, row.file.name, row.note, row.activity]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <div className="space-y-4">
      <Folders
        folder={folder}
        files={files}
        id={work.id}
        editable={canEdit}
        open={(name) => {
          choose(name);
          pick(undefined);
          search('');
          tell('');
        }}
      />
      <div className={current ? 'grid gap-4 lg:grid-cols-[2fr_3fr]' : ''}>
        <article>
          <h2>Archivos · {shown.length}</h2>
          {canEdit ? (
            <Upload folder={folder} add={add} />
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
          <div className="pb-14">
            {!shown.length && (
              <p>{query ? 'Sin coincidencias.' : 'No hay archivos en esta carpeta.'}</p>
            )}
            {shown.map((row) => (
              <FileRow key={row.id} row={row} current={current} pick={pick} />
            ))}
          </div>
        </article>
        {current && (
          <div className="min-w-0 order-first lg:order-last">
            <button className="mb-2" onClick={() => pick(undefined)}>
              Cerrar vista previa
            </button>
            <Viewer key={current.id} doc={current} work={work} reload={reload} />
          </div>
        )}
      </div>
    </div>
  );
}
