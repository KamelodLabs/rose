import { useEffect, useMemo, useState } from 'react';
import type { SharedProject, FileRef } from '@/shared/continuity/project';
import { catalog, simplify } from './catalog';
import { readPackage } from './package-reader';
import { technical } from './formats';
import { Preview } from './files';
import { usePage } from './window';
type Match = { file: FileRef; excerpt: string; title: string };
function match(file: FileRef, terms: string[]): Match | undefined {
  const data = Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0));
  const doc = readPackage(technical(file.name), data);
  for (const section of doc.sections) {
    const excerpt = [section.detail, section.body].filter(Boolean).join(' · ');
    const text = simplify(section.title + ' ' + excerpt);
    if (terms.every((term) => text.includes(term))) return { file, title: section.title, excerpt };
  }
}
function useSearch(files: FileRef[], query: string) {
  const [state, set] = useState({ count: 0, errors: 0, results: [] as Match[] });
  useEffect(() => {
    let count = 0,
      errors = 0;
    const results: Match[] = [];
    const terms = simplify(query).split(' ');
    function next() {
      const file = files[count++];
      if (!file) return;
      try {
        const result = match(file, terms);
        if (result) results.push(result);
      } catch {
        errors++;
      }
      set({ count, errors, results: [...results] });
      if (count < files.length) timer = setTimeout(next, 0);
    }
    let timer = setTimeout(next, 0);
    return () => clearTimeout(timer);
  }, [files, query]);
  return state;
}
function Extracts({ files, query }: { files: FileRef[]; query: string }) {
  const { count, errors, results } = useSearch(files, query);
  const page = usePage(results, 'Páginas de citas', query);
  return (
    <div className="grid gap-3">
      <p role="status" className="text-sm text-muted">
        Revisados {count} de {files.length} · Con coincidencias {results.length}
        {errors > 0 ? ' · Sin lectura ' + errors : ''}
      </p>
      {page.controls}
      {page.items.map(({ file, title, excerpt }, index) => (
        <section
          key={index}
          className="space-y-2 rounded-control border border-line p-3 text-sm wrap-anywhere"
        >
          <Preview file={file} label={file.name} />
          <p className="font-semibold">
            {title}
            {file.version ? ' · v' + file.version : ''}
          </p>
          <blockquote className="max-h-44 overflow-auto whitespace-pre-wrap">{excerpt}</blockquote>
        </section>
      ))}
    </div>
  );
}
export function ContentSearch({
  project,
  task,
  query,
}: {
  project: SharedProject;
  task?: string;
  query: string;
}) {
  const [active, start] = useState(false);
  const files = useMemo(
    () =>
      catalog(project)
        .filter((item) => !task || item.task === task)
        .map((i) => i.file)
        .filter((file) =>
          ['docx', 'bcf', 'bcfzip', 'zip', 'bc3', 'xer', 'xml'].includes(technical(file.name)),
        ),
    [project, task],
  );
  if (!files.length || !simplify(query)) return null;
  return (
    <div className="space-y-2">
      <button
        type="button"
        className="min-h-11 text-sm underline"
        aria-expanded={active}
        onClick={() => start(!active)}
      >
        {active
          ? 'Cerrar búsqueda en contenido'
          : 'Buscar dentro de DOCX, BCF, BC3, ZIP y programas XML o XER'}{' '}
        · {files.length}
      </button>
      {active && <Extracts files={files} query={query} />}
    </div>
  );
}
