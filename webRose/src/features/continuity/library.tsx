import { MoveFiles } from './move-files';
import { usePage, useViewValue } from './window';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button } from '@/shared/ui/button';
import { displayDate } from '@/shared/continuity/display';
import type { FileRef } from '@/shared/continuity/project';
import { Intake } from './intake';
import { Preview } from './files';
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
function Credit({ item: { date, report, activity } }: { item: Item }) {
  return (
    <p className="text-muted">
      {displayDate(date)}
      {report?.authorName && <span className="block">Registró · {report.authorName}</span>}
      {activity?.owner && <span className="block">Responsable · {activity.owner}</span>}
    </p>
  );
}
function Details(props: Props) {
  const { item, readOnly } = props;
  const { file, activity, turns, report } = item;
  const edits = file.filing ?? [];

  return (
    <article
      tabIndex={-1}
      id={item.anchor}
      className="grid min-w-0 content-start gap-2 border-t border-line pt-4 text-sm"
    >
      <Preview file={file} label={item.label} />
      <Caption file={file} />{' '}
      <p>
        {activity?.title ?? 'Obra'} · {file.folder || 'General'}{' '}
        {file.version ? ' · v' + file.version : ''}
      </p>
      <Credit item={item} />
      {report && (
        <Link className="source-link" href={'/evidencia#' + report.id}>
          Ver registro · {report.mode ?? 'Campo'} →
        </Link>
      )}
      {turns.map(({ prompt, dates }) => (
        <details key={prompt} className="min-w-0 break-words">
          <summary className="cursor-pointer py-2">
            Dosp · {prompt} · {dates.length === 1 ? '1 consulta' : dates.length + ' consultas'}
          </summary>
          <ol className="max-h-44 overflow-auto text-muted">
            {dates.map((d, i) => (
              <li key={d + i}>
                <time dateTime={d}>{displayDate(d)}</time>
              </li>
            ))}
          </ol>
        </details>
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
function ActiveFilters({
  filters,
  clear,
  project,
}: {
  filters: typeof reset;
  clear: (key: keyof typeof reset) => void;
  project: ProgramProps['project'];
}) {
  const active = (Object.keys(filters) as (keyof typeof reset)[]).filter(
    (k) => k !== 'text' && filters[k],
  );
  if (!active.length) return null;
  return (
    <div className="flex flex-wrap gap-2 sm:hidden">
      {active.map((k) => {
        const label =
          k === 'task'
            ? (project.tasks.find((t) => t.id === filters.task)?.title ?? 'Actividad no disponible')
            : filters[k];
        return (
          <button
            key={k}
            className="max-w-full truncate rounded-control bg-raised px-3 min-h-11 text-sm"
            aria-label={'Quitar filtro ' + label}
            onClick={() => clear(k)}
          >
            {label} ×
          </button>
        );
      })}
    </div>
  );
}
export function Library(props: ProgramProps) {
  const { project, update, readOnly } = props;
  const all = catalog(project);
  const [expanded, toggle] = useState(false);
  const [filters, set] = useViewValue(project.id, 'files-filter', reset);
  const [recent, limit] = useViewValue(project.id, 'files-recent', false);

  const folders = [...new Set(all.map((i) => i.file.folder).filter(Boolean))];
  const owners = [...new Set(all.flatMap((i) => i.authors))];
  function add(files: FileRef[]) {
    update({ ...project, documents: [...files, ...project.documents] });
    set({ ...reset, folder: files[0]?.folder ?? '', task: files[0]?.taskId ?? '' });
    limit(false);
  }
  const matches = filterFiles(all, filters);
  const files = recent ? matches.slice(0, 10) : matches;
  const page = usePage(
    files,
    'Páginas de archivos',
    JSON.stringify([filters, recent]),
    (item) => item.anchor ?? '',
  );
  function bind(key: keyof typeof reset) {
    return {
      value: filters[key],
      onChange: (e: { target: { value: string } }) => set({ ...filters, [key]: e.target.value }),
    };
  }
  return (
    <div className="document-library space-y-3 sm:space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          className="min-w-0 w-full sm:w-auto grow"
          aria-label="Buscar archivos"
          placeholder="Buscar archivos, actividades o etiquetas"
          {...bind('text')}
        />
        <Button variant="secondary" aria-pressed={recent} onClick={() => limit(!recent)}>
          {recent ? 'Ver todos' : '10 recientes'}
        </Button>
        <button
          type="button"
          className="min-h-11 text-sm font-medium sm:hidden"
          aria-expanded={expanded}
          aria-controls="file-filters"
          onClick={() => toggle(!expanded)}
        >
          {expanded ? 'Cerrar filtros' : 'Filtros'}
        </button>
      </div>
      <ActiveFilters
        filters={filters}
        project={project}
        clear={(key) => set({ ...filters, [key]: '' })}
      />
      <div
        id="file-filters"
        className={'flex-wrap gap-3 text-sm sm:flex ' + (expanded ? 'flex' : 'hidden')}
      >
        <select aria-label="Carpeta" {...bind('folder')}>
          <option value="">Todas las carpetas</option>
          {folders.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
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
        <Intake
          key={project.id}
          project={project}
          folder={filters.folder}
          task={filters.task}
          add={add}
        />
      )}
      {!readOnly && (
        <MoveFiles
          key={'move-' + project.id}
          project={project}
          update={update}
          items={files}
          go={(folder) => {
            set({ ...reset, folder });
            limit(false);
          }}
        />
      )}
      <p role="status" className="text-sm text-muted">
        {files.length} de {all.length} archivos
      </p>
      {page.anchor.startsWith('document-') && !all.some((item) => item.anchor === page.anchor) && (
        <p role="status">El enlace ya no identifica un archivo. Busca por nombre o actividad.</p>
      )}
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
