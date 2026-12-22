import { useEffect, useRef, useState } from 'react';
import { relocation, moveLabel, toggleFiles } from '@rose/plan-review/filing';
import type { FileRef } from '@/shared/continuity/project';
import { Button } from '@/shared/ui/button';
import type { ProgramProps } from './program';
import type { Item } from './catalog';
import { usePage } from './window';

type Props = ProgramProps & { items: Item[]; go: (folder: string) => void };
export function MoveFiles(props: Props) {
  const [open, show] = useState(false);
  const [message, tell] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-3">
      {props.items.length > 0 && (
        <Button
          variant="secondary"
          onClick={() => {
            show(true);
            tell('');
          }}
        >
          Mover archivos
        </Button>
      )}
      {message && <p role="status">{message}</p>}
      {open && <Selection {...props} close={() => show(false)} tell={tell} />}
    </div>
  );
}
function Selection({
  project,
  update,
  items,
  close,
  tell,
  go,
}: Props & { close: () => void; tell: (s: string) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [selected, set] = useState(new Set<FileRef>());
  const [target, write] = useState('');
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const page = usePage(items, 'Archivos para mover', String(items.length));
  const files = page.items.map((i) => i.file);
  const plan = relocation(project, selected, target);
  function apply() {
    update({ ...project, ...plan.apply() });
    go(plan.folder);
    tell('Archivos movidos · ' + plan.count + ' · ' + (plan.folder || 'Raíz'));
    ref.current?.close();
  }
  return (
    <dialog
      onClose={close}
      aria-label="Mover archivos"
      className="m-auto max-h-[90dvh] w-[min(34rem,92vw)] overflow-auto rounded-control border border-line bg-canvas p-4 text-ink backdrop:bg-black/40"
      ref={ref}
    >
      <div className="grid gap-3">
        <h2 className="text-lg font-semibold">Mover archivos · {selected.size} seleccionados</h2>
        <p className="text-sm">
          Incluye todas las versiones de cada documento. Los adjuntos siguen vinculados a sus
          partes.
        </p>
        <label className="grid gap-1">
          Carpeta de destino
          <input
            list="folders"
            maxLength={80}
            value={target}
            onChange={(e) => write(e.target.value)}
            placeholder="Raíz de Drive"
          />
        </label>
        {plan.error && (
          <p role="alert" className="text-danger">
            {plan.error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => ref.current?.close()}>
            Cancelar
          </Button>
          <Button disabled={!!plan.error || !plan.count} onClick={apply}>
            {moveLabel(plan.count, plan.folder)}
          </Button>
        </div>
        {page.controls}
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={!!files.length && files.every((f) => selected.has(f))}
            onChange={() => set(toggleFiles(selected, files))}
          />
          Esta página · {files.length}
        </label>
        <div className="max-h-[38dvh] overflow-auto">
          {page.items.map(({ file, report }, i) => (
            <label
              key={i}
              className="flex min-h-12 cursor-pointer items-center gap-3 border-t border-line py-2 text-sm"
            >
              <input
                type="checkbox"
                checked={selected.has(file)}
                onChange={() => set(toggleFiles(selected, [file]))}
              />
              <span className="min-w-0 break-all">
                {file.name} · {file.folder || 'Raíz'} · {report?.title || 'v' + (file.version ?? 1)}
              </span>
            </label>
          ))}
        </div>
      </div>
    </dialog>
  );
}
