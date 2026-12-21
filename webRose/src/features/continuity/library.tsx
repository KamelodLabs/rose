import { usePage, useViewValue } from './window';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button } from '@/shared/ui/button';
import { displayDate } from '@/shared/continuity/display';
import type { FileRef } from '@/shared/continuity/project';
import { Preview, Upload } from './files';
import type { ProgramProps } from './program';
import { catalog, applyFiling, revisions, filterFiles, reset, type Item } from './catalog';

type Props = ProgramProps & { item: Item };

function Organize({ project, update, item }: Props) {
  const { file } = item;
  const entry = file.filing?.[0];
  const [error, tell] = useState('');
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const get = (key: string) => String(data.get(key)).trim();
    const next = applyFiling(project, item, {
      date: new Date().toISOString(),
      title: get('title') || file.name,
      tags: get('tags'),
      note: get('note'),
      folder: get('folder'),
    });
    if (!next) return tell('Hay otro documento de ese nombre en destino. Elige otra carpeta.');
    const sheet = e.currentTarget.closest('details')!;
    sheet.open = false;
    sheet.querySelector('summary')?.focus();
    update(next);
  }
  return (
    <details className="action-sheet">
      <summary>Organizar</summary>
      <form className="grid gap-3" onSubmit={save}>
        <label>
          Nombre visible
          <input name="title" defaultValue={entry?.title ?? file.name} />
        </label>
        <label>
          {item.report ? 'Carpeta' : 'Carpeta de todas las versiones'}
          <input list="folders" name="folder" defaultValue={file.folder} />
        </label>
        <label>
          Etiquetas
          <input name="tags" placeholder="Frente, estructura" defaultValue={entry?.tags} />
        </label>
        <label>
          Anotación
          <textarea name="note" defaultValue={entry?.note} />
        </label>
        {error && <p role="alert">{error}</p>}
        <Button type="submit">Guardar ficha</Button>
      </form>
    </details>
  );
}

function Caption({ file }: { file: FileRef }) {
  const entry = file.filing?.[0];
  return (
    <>
      {' '}
      {entry?.title && entry.title !== file.name && (
        <h2 className="font-semibold">{entry.title}</h2>
      )}
      {entry?.tags && <span className="review-state justify-self-start">{entry.tags}</span>}
      {entry?.note && <p>{entry.note}</p>}
    </>
  );
}
function Compare({ item: { report, file }, project }: Props) {
  const previous = report
    ? undefined
    : revisions(project, file).find((f) => (f.version ?? 1) < (file.version ?? 1));

  return (
    <>
      {' '}
      {previous && (
        <details>
          <summary>Comparar con v{previous.version ?? 1}</summary>
          <p>{file.data === previous.data ? 'Contenido idéntico' : 'Contenido distinto'}</p>
          <p className="text-muted">{displayDate(previous.added ?? '')}</p>
          <Preview file={previous} />
        </details>
      )}
    </>
  );
}
function documentAnchor({ project, item }: Props) {
  return item.report ? undefined : 'document-' + project.documents.indexOf(item.file);
}
function Details(props: Props) {
  const { item, readOnly } = props;
  const { file, activity, authors, turns, report, date } = item;
  const edits = file.filing ?? [];

  return (
    <article
      tabIndex={-1}
      id={documentAnchor(props)}
      className="grid min-w-0 content-start gap-2 border-t border-line pt-4 text-sm"
    >
      <Preview file={file} />
      <Caption file={file} />{' '}
      <p>
        {activity?.title ?? 'Obra'} · {file.folder || 'General'}{' '}
        {file.version ? ' · v' + file.version : ''}
      </p>
      <p className="text-muted">
        {authors.join(' · ')} {displayDate(date)}
      </p>
      {report && (
        <Link className="source-link" href={'/evidencia#' + report.id}>
          Ver registro · {report.mode ?? 'Campo'} →
        </Link>
      )}
      {turns.map((t) => (
        <p key={t.created}>Dosp · {t.prompt}</p>
      ))}
      <Compare {...props} />{' '}
      {!!edits.length && (
        <details>
          <summary>Historial · {edits.length}</summary>
          {edits.map((e) => (
            <p key={e.date} className="border-t border-line py-2">
              {displayDate(e.date)} · {e.title} · {e.folder || 'General'} · {e.tags} {e.note}
            </p>
          ))}
        </details>
      )}
      {!readOnly && <Organize {...props} />}
    </article>
  );
}
export function Library(props: ProgramProps) {
  const { project, update, readOnly } = props;
  const all = catalog(project);
  const [filters, set] = useViewValue(project.id, 'files-filter', reset);
  const [recent, limit] = useViewValue(project.id, 'files-recent', false);
  const [destination, move] = useState('');
  const folders = [...new Set(all.map((i) => i.file.folder).filter(Boolean))];
  const owners = [...new Set(all.flatMap((i) => i.authors))];
  function add(file: FileRef) {
    const target = { ...file, folder: destination.trim(), taskId: filters.task || undefined };
    const prior = revisions(project, target)[0];
    const version = prior ? (prior.version ?? 1) + 1 : 1;
    update({ ...project, documents: [{ ...target, version }, ...project.documents] });
    set({ ...reset, folder: target.folder });
    limit(false);
  }
  const matches = filterFiles(all, filters);
  const files = recent ? matches.slice(0, 10) : matches;
  const page = usePage(
    files,
    'Páginas de archivos',
    JSON.stringify([filters, recent]),
    (item) => documentAnchor({ ...props, item }) ?? '',
  );
  function bind(key: keyof typeof reset) {
    return {
      value: filters[key],
      onChange: (e: { target: { value: string } }) => set({ ...filters, [key]: e.target.value }),
    };
  }
  return (
    <div className="document-library space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          className="grow"
          aria-label="Buscar archivos"
          placeholder="Nombre, actividad, nota o etiqueta"
          {...bind('text')}
        />
        <Button variant="secondary" aria-pressed={recent} onClick={() => limit(!recent)}>
          {recent ? 'Ver todos' : '10 recientes'}
        </Button>
        <select aria-label="Carpeta" {...bind('folder')}>
          <option value="">Todas las carpetas</option>
          {folders.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap gap-3 text-sm">
        <select aria-label="Actividad vinculada" {...bind('task')}>
          <option value="">Toda la obra</option>
          {project.tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
        <select aria-label="Responsable" {...bind('owner')}>
          <option value="">Responsable o autor</option>
          {owners.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        <select aria-label="Tipo de archivo" {...bind('kind')}>
          <option value="">Todos los tipos</option>
          <option>Imagen</option>
          <option>PDF</option>
          <option>Otros formatos</option>
        </select>
        <input type="date" aria-label="Fecha del archivo" {...bind('date')} />
        <Button
          variant="ghost"
          onClick={() => {
            set(reset);
            limit(false);
          }}
        >
          Limpiar filtros
        </Button>
      </div>
      <datalist id="folders">
        {folders.map((f) => (
          <option key={f}>{f}</option>
        ))}
      </datalist>
      {!readOnly && (
        <details className="action-sheet">
          <summary>Agregar documento</summary>
          <p className="text-sm text-muted">
            Imágenes, PDF, hojas de cálculo, planos, modelos, programas, presupuestos, multimedia y
            ZIP. Se conserva el original. La vista previa depende del formato.
          </p>
          <p className="my-2 text-sm">
            Destino: {project.tasks.find((t) => t.id === filters.task)?.title ?? 'Obra'}. Conserva
            el nombre original, la carpeta y la actividad para subir otra versión.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              list="folders"
              value={destination}
              onChange={(e) => move(e.target.value)}
              aria-label="Carpeta de destino"
              placeholder="Carpeta nueva o existente"
            />
            <Upload documents key={destination + filters.task} label="Subir archivo" select={add} />
          </div>
        </details>
      )}
      <p className="text-sm text-muted">
        {files.length} de {all.length} · Archivos de obra · Hasta 10 MB por archivo.
      </p>
      {page.controls}
      {!files.length && <p>No hay archivos en esta vista.</p>}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {page.items.map((item) => (
          <Details
            key={[
              item.report?.id,
              item.date,
              item.file.name,
              item.file.folder,
              item.file.version,
              item.file.filing?.[0]?.date,
              all.indexOf(item),
            ].join(':')}
            {...props}
            item={item}
          />
        ))}
      </div>
    </div>
  );
}
