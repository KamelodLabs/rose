import { useState, useMemo, useRef } from 'react';
import { Button } from '@/shared/ui/button';
import type { FileRef, SharedProject } from '@/shared/continuity/project';
import { accepted } from './files';
import { candidate, prepare, type Candidate } from './intake-data';
type Props = {
  project: SharedProject;
  folder: string;
  task: string;
  add: (files: FileRef[]) => void;
};
function status(row: Candidate) {
  if (!row.file) return row.error;
  return row.file.version === 1 ? 'Nuevo' : 'Nueva versión · v' + row.file.version;
}
function Review({ rows, remove }: { rows: Candidate[]; remove: (index: number) => void }) {
  const [onlyErrors, filter] = useState(false);
  const missing = rows.filter((row) => !row.file).length;
  const errors = onlyErrors && missing > 0;
  return (
    <>
      {missing > 0 && (
        <button
          type="button"
          aria-pressed={errors}
          onClick={() => filter(!errors)}
          className="min-h-10 justify-self-start text-left underline"
        >
          {errors
            ? 'Mostrar todos'
            : missing === 1
              ? 'Revisar 1 archivo omitido'
              : 'Revisar ' + missing + ' archivos omitidos'}
        </button>
      )}
      <ul className="max-h-80 overflow-auto">
        {rows.map((row, index) =>
          errors && row.file ? null : (
            <li key={index} className="flex flex-wrap items-center gap-3 border-t border-line py-2">
              <span className="min-w-24 flex-1 wrap-anywhere" title={row.name}>
                {row.name}
              </span>
              <span className="text-muted">{status(row)}</span>
              <button
                type="button"
                aria-label={'Quitar ' + row.name}
                className="min-h-10 px-2 underline"
                onClick={() => remove(index)}
              >
                Quitar
              </button>
            </li>
          ),
        )}
      </ul>
    </>
  );
}
export function Intake({ project, folder, task, add }: Props) {
  const [rows, set] = useState<Candidate[]>([]);
  const [target, assign] = useState({ folder, task });
  const [drag, over] = useState(false);
  const [progress, tell] = useState('');
  const token = useRef(0);
  const pending = useMemo(
    () => prepare(project, rows, target.folder, target.task),
    [project, rows, target],
  );
  const ready = pending.flatMap((row) => row.file ?? []);
  const valid = available(project, target.task);
  async function receive(list: FileList) {
    const files = Array.from(list);
    if (!files.length || progress) return;
    if (!rows.length) assign({ folder, task });
    const id = ++token.current;
    const next: Candidate[] = [];
    for (const file of files) {
      tell('Leyendo ' + (next.length + 1) + ' de ' + files.length);
      next.push(await candidate(file));
      if (id !== token.current) return;
    }
    set((previous) => [...previous, ...next]);
    tell('');
  }
  function clear() {
    token.current++;
    set([]);
    tell('');
  }
  return (
    <section
      className="grid min-w-0 gap-3 rounded-panel border border-line p-3 text-sm"
      aria-label="Agregar documentos"
      tabIndex={0}
      onDragOver={(e) => {
        e.preventDefault();
        over(true);
      }}
      onDragLeave={(e) => {
        if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
          over(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        over(false);
        void receive(e.dataTransfer.files);
      }}
      onPaste={(e) => {
        if (e.clipboardData.files.length) {
          e.preventDefault();
          void receive(e.clipboardData.files);
        }
      }}
    >
      <div
        className={
          'flex flex-wrap items-center gap-3 rounded-control border border-dashed border-line p-3 ' +
          (drag ? 'bg-raised' : '')
        }
      >
        <label className="inline-flex min-h-10 cursor-pointer items-center rounded-control bg-ink px-4 font-medium text-canvas focus-within:ring-2">
          Agregar archivos
          <input
            className="sr-only"
            type="file"
            multiple
            accept={accepted(true)}
            disabled={!!progress}
            aria-label="Subir archivo"
            onChange={(e) => {
              if (e.target.files) void receive(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
        <p className="text-muted">{progress || 'Arrastra o pega aquí · Hasta 10 MB por archivo'}</p>
      </div>
      {!!rows.length && (
        <>
          <div className="flex flex-wrap gap-3">
            <label className="grid min-w-0 flex-1 gap-1">
              Carpeta de destino
              <input
                className="min-w-0"
                list="folders"
                placeholder="General"
                value={target.folder}
                onChange={(e) => assign({ ...target, folder: e.target.value })}
              />
            </label>
            <label className="grid min-w-0 flex-1 gap-1">
              Vincular a
              <select
                className="min-w-0"
                value={target.task}
                onChange={(e) => assign({ ...target, task: e.target.value })}
              >
                <option value="">Toda la obra</option>
                {project.tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!valid && <p role="alert">La actividad ya no está disponible. Elige otro destino.</p>}
          <Review rows={pending} remove={(i) => set(rows.filter((_, j) => j !== i))} />
        </>
      )}
      {(!!rows.length || !!progress) && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <span className="mr-auto" role="status">
            {pending.length > 0 ? ready.length + ' de ' + pending.length : ''}
          </span>
          <Button size="sm" variant="secondary" onClick={clear}>
            Cancelar
          </Button>
          <Button
            size="sm"
            disabled={blocked(valid, progress, ready.length)}
            onClick={() => {
              add(ready.reverse());
              clear();
            }}
          >
            Guardar {ready.length} {ready.length === 1 ? 'archivo' : 'archivos'}
          </Button>
        </div>
      )}
    </section>
  );
}
function available(project: SharedProject, task: string) {
  return !task || project.tasks.some((t) => t.id === task);
}
function blocked(valid: boolean, progress: string, count: number) {
  return !valid || !!progress || !count;
}
