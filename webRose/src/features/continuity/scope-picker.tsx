import { useMemo, useState } from 'react';
import type { Activity } from '@/shared/continuity/project';
import { displayDate } from '@/shared/continuity/display';
import { Button } from '@/shared/ui/button';
import { usePage } from './window';
type Props = { tasks: Activity[]; task: string; select: (id: string) => void };
function text(s: string) {
  return s
    .normalize('NFD')
    .replace(/\u0301/g, '')
    .toLowerCase()
    .trim();
}
function Finder({ tasks, select, task }: Props) {
  const [query, set] = useState('');
  const index = useMemo(
    () => tasks.map((t) => ({ t, search: text([t.title, t.owner, t.plan?.front].join(' ')) })),
    [tasks],
  );
  const words = text(query).split(/\s+/);
  const rows = index.filter((r) => words.every((w) => r.search.includes(w)));
  const page = usePage(rows, 'Actividades para Dosp', query);
  return (
    <>
      <label className="grid gap-2 text-sm">
        Buscar actividad, frente o responsable
        <input
          autoFocus
          type="search"
          className="w-full rounded-control border border-line bg-canvas p-3"
          value={query}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && rows.length === 1) {
              e.preventDefault();
              select(rows[0]!.t.id);
            }
          }}
        />
      </label>
      <Button variant="secondary" onClick={() => select('')}>
        Toda la obra
      </Button>
      <p aria-live="polite" className="text-sm text-muted">
        {rows.length ? 'Resultados · ' + rows.length : 'Sin coincidencias. Prueba con otro nombre.'}
      </p>
      {page.controls}
      <div className="max-h-[45dvh] overflow-y-auto" key={page.items[0]?.t.id}>
        {page.items.map(({ t }) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={task === t.id}
            onClick={() => select(t.id)}
            className="grid min-h-12 w-full gap-1 border-b border-line p-3 text-left hover:bg-raised aria-pressed:bg-raised"
          >
            <strong className="break-words">{t.title}</strong>
            <span className="text-sm text-muted">
              {[t.plan?.front, t.owner, t.due ? displayDate(t.due) : 'Sin fecha']
                .filter(Boolean)
                .join(' · ')}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
export function ScopePicker(props: Props) {
  const [open, set] = useState(false);
  const title = props.tasks.find((t) => t.id === props.task)?.title ?? 'Toda la obra';
  const close = () => set(false);
  return (
    <>
      <Button
        variant="secondary"
        aria-haspopup="dialog"
        aria-label={'Consultar · ' + title}
        onClick={() => set(true)}
      >
        <span className="block max-w-[min(15rem,40vw)] truncate">{title} ▾</span>
      </Button>
      {open && (
        <dialog
          ref={(node) => {
            if (node && !node.open) {
              if (node.showModal) node.showModal();
              else node.open = true;
            }
          }}
          onCancel={close}
          aria-label="Alcance de Dosp"
          className="fixed inset-0 m-auto max-h-[90dvh] w-[min(32rem,94vw)] rounded-2xl border border-line bg-canvas p-5 text-ink shadow-lg backdrop:bg-black/30"
        >
          <div className="grid gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Consultar en</h2>
              <Button size="sm" variant="ghost" onClick={close}>
                Cerrar
              </Button>
            </div>
            <Finder
              {...props}
              select={(id) => {
                props.select(id);
                close();
              }}
            />
          </div>
        </dialog>
      )}
    </>
  );
}
