import { ContentSearch } from './content-search';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { SharedProject, Turn } from '@/shared/continuity/project';
import { displayDate } from '@/shared/continuity/display';
import { fileResults, fileTerms } from './catalog';
import { Preview } from './files';
import { usePage } from './window';

function caption(
  file: ReturnType<typeof fileResults>[number]['file'],
  report: ReturnType<typeof fileResults>[number]['report'],
) {
  return file.filing?.[0]?.title || (report && file.image ? 'Foto · ' + report.title : file.name);
}
export function FileAnswer({ project, turn }: { project: SharedProject; turn: Turn }) {
  const task = turn.scope === 'task' ? turn.taskId : undefined;
  const title = project.tasks.find((t) => t.id === task)?.title;
  const [query, set] = useState(() => fileTerms(turn.prompt, title));
  const [pdf, filter] = useState(/\bpdfs?\b/i.test(turn.prompt));
  const matches = useMemo(
    () => fileResults(project, task, query, pdf),
    [project, task, query, pdf],
  );
  const page = usePage(matches, 'Resultados de Drive', JSON.stringify([task, query, pdf]));
  return (
    <article className="studio-result space-y-3">
      <h3 className="font-semibold">Archivos · {title ?? project.name}</h3>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          className="min-w-0 flex-1 rounded-control border border-line bg-canvas p-2"
          aria-label="Filtrar resultados de Drive"
          placeholder="Nombre, etiqueta o autor"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={pdf} onChange={(e) => filter(e.target.checked)} />
          Solo PDF
        </label>
      </div>
      {query.trim() && (
        <ContentSearch
          key={JSON.stringify([task, query, pdf])}
          pdf={pdf}
          automatic={
            /\b(dentro|contenido|texto|menciona[n]?|contienen?)\b/i.test(turn.prompt) &&
            query === fileTerms(turn.prompt, title)
          }
          project={project}
          task={task}
          query={query}
        />
      )}
      <p role="status" className="text-sm text-muted">
        {matches.length
          ? matches.length + ' en el catálogo actual'
          : 'Coincidencias por nombre o ficha · 0'}
      </p>
      {page.controls}
      <div className="grid gap-3 sm:grid-cols-2">
        {page.items.map(({ file, report, activity, date }, i) => (
          <section
            key={i + query + date + file.name}
            className="grid min-w-0 content-start gap-2 rounded-control border border-line p-3 text-sm"
          >
            <Preview file={file} label={caption(file, report)} />
            {report?.note && <p className="line-clamp-2">{report.note}</p>}
            <p>
              {[
                file.folder,
                activity?.title,
                file.version && 'V' + file.version,
                date && displayDate(date),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            {report && (
              <Link className="underline" href={'/evidencia#' + report.id}>
                Ver reporte
              </Link>
            )}
          </section>
        ))}
      </div>
      <Link className="inline-block underline" href="/resumen?vista=archivos">
        Explorar archivos
      </Link>
    </article>
  );
}
