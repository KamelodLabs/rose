type History = { date: string; folder: string; title: string; tags: string; note: string };
type DocumentFile = { name: string; taskId?: string; folder?: string; filing?: History[] };
const series = (file: DocumentFile, folder = file.folder ?? '') =>
  JSON.stringify([file.name, file.taskId, folder]);
function changes<F extends DocumentFile>(docs: F[], chosen: Set<F>, folder: string) {
  const origins = new Map<string, string>();
  for (const file of docs) {
    if (!chosen.has(file) && (file.folder ?? '') !== folder) continue;
    const dest = series(file, folder);
    if (origins.has(dest) && origins.get(dest) !== series(file))
      return 'Ya hay otra serie de ' + file.name + ' en el destino o en la selección.';
    origins.set(dest, series(file));
  }
  return '';
}
export function relocation<F extends DocumentFile, R extends { files: F[] }>(
  project: { documents: F[]; reports: R[] },
  chosen: Set<F>,
  target: string,
) {
  const folder = target.trim();
  const seriesKeys = new Set(project.documents.filter((f) => chosen.has(f)).map((f) => series(f)));
  const moved = new Set(
    project.documents.filter((f) => seriesKeys.has(series(f)) && (f.folder ?? '') !== folder),
  );
  const found = new Set(project.documents.filter((f) => chosen.has(f)));
  for (const row of project.reports) {
    for (const file of row.files) {
      if (!chosen.has(file)) continue;
      found.add(file);
      if ((file.folder ?? '') !== folder) moved.add(file);
    }
  }
  const error =
    found.size !== chosen.size
      ? 'La selección cambió. Vuelve a elegir los archivos.'
      : changes(project.documents, chosen, folder);
  function apply() {
    if (error || !moved.size) throw Error(error || 'Sin cambios');
    const date = new Date().toISOString();
    function move(file: F): F {
      if (!moved.has(file)) return file;
      const entry = { title: file.name, tags: '', note: '', ...file.filing?.[0], date, folder };
      return { ...file, folder, filing: [entry, ...(file.filing ?? [])] };
    }
    return {
      documents: project.documents.map(move),
      reports: project.reports.map((r) =>
        r.files.some((f) => moved.has(f)) ? { ...r, files: r.files.map(move) } : r,
      ),
    };
  }
  return { folder, error, count: moved.size, apply };
}
export function moveLabel(count: number, folder: string) {
  return count
    ? 'Mover ' +
        count +
        (count === 1 ? ' archivo' : ' archivos') +
        ' a ' +
        (folder || 'la raíz de Drive')
    : 'Sin cambios de carpeta';
}

export function toggleFiles<F>(selected: Set<F>, files: F[]) {
  const next = new Set(selected);
  const remove = files.every((f) => selected.has(f));
  for (const f of files) {
    if (remove) next.delete(f);
    else next.add(f);
  }
  return next;
}
