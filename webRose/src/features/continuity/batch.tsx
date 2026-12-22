import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/shared/ui/icon';
import { displayDate } from '@/shared/continuity/display';
import type { Activity } from '@/shared/continuity/project';
import { SaveScenario, Versions } from './versions';
import { shift } from '@/shared/continuity/calendar';
import { Button } from '@/shared/ui/button';
import { reviseDates } from './plan';
import type { ProgramProps } from './program';
const input = 'min-w-0 max-w-full rounded-control border border-line bg-canvas px-3 py-2 text-sm';
type Props = ProgramProps & {
  save: (rows: Activity[]) => void;
  selected: string[];
  clear: () => void;
};
type Selection = { ids: string[]; days: number; owner: string; front: string };
function shifted(t: Activity, s: Selection) {
  if (!s.ids.includes(t.id)) return t;
  if (s.days && !t.due) throw Error('Asigna una fecha a ' + t.title + ' antes de moverla.');
  const due = s.days ? shift(t, t.due, s.days) : t.due;
  return {
    ...t,
    due,
    owner: s.owner.trim() || t.owner,
    plan: s.front.trim() ? { ...t.plan, front: s.front.trim() } : t.plan,
  };
}
function preview(tasks: Activity[], selection: Selection) {
  try {
    const rows = tasks.map((t) => shifted(t, selection));
    const next = reviseDates(rows, rows[0]!);
    return { next };
  } catch (error) {
    return { error: (error as Error).message };
  }
}
const display = (t: Activity) =>
  [t.due || 'Sin fecha', t.owner, t.plan?.front].filter(Boolean).join(' · ');
function formatted(t: Activity) {
  return [displayDate(t.due), t.owner, t.plan?.front].filter(Boolean).join(' · ');
}
export function Comparison({
  tasks,
  next,
  selected,
}: {
  tasks: Activity[];
  next: Activity[];
  selected?: string[];
}) {
  const changes = next.flatMap((t, i) =>
    display(t) !== display(tasks[i]!) ? [{ before: tasks[i]!, after: t }] : [],
  );
  if (!changes.length)
    return <p className="text-sm text-muted">Sin cambios respecto al programa actual.</p>;
  return (
    <div className="max-h-60 overflow-y-auto text-sm" role="status">
      {changes.map(({ before, after }) => (
        <div key={before.id} className="grid gap-2 border-b border-line py-2 sm:grid-cols-3">
          <strong>
            {after.title}
            {!!selected?.length && !selected.includes(after.id) && (
              <span className="block text-xs font-normal text-muted">Por dependencia</span>
            )}
          </strong>
          <span className="text-muted">{formatted(before)}</span>
          <span>→ {formatted(after)}</span>
        </div>
      ))}
    </div>
  );
}
export { ScenarioImpact } from './scenario-impact';
import { ScenarioImpact } from './scenario-impact';
export function Batch(props: Props) {
  return (
    <>
      <Versions {...props} />
      {props.selected.length > 0 && <SelectionTools {...props} />}
    </>
  );
}
function SelectionTools(props: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const [editing, set] = useState(false);
  const amount = props.selected.length;
  function edit() {
    const d = panel.current!;
    set(true);
    if (d.showModal) d.showModal();
    else d.setAttribute('open', '');
  }
  function close() {
    const d = panel.current!;
    if (d.close) d.close();
    else d.removeAttribute('open');
    set(false);
  }
  const label = amount === 1 ? '1 actividad' : amount + ' actividades';
  return createPortal(
    <>
      <div className="selection-dock" role="group" aria-label="Acciones de selección">
        <span aria-live="polite">{label}</span>
        <button type="button" aria-haspopup="dialog" onClick={edit}>
          Editar selección
        </button>
        <button type="button" aria-label="Limpiar selección" onClick={props.clear}>
          <Icon name="x" />
        </button>
      </div>
      <dialog
        ref={panel}
        aria-label="Editar selección"
        className="selection-dialog"
        onClose={() => set(false)}
      >
        <header className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Editar {label}</h2>
          <Button variant="ghost" onClick={close}>
            Cancelar
          </Button>
        </header>
        {editing && (
          <BatchEditor
            {...props}
            clear={() => {
              close();
              props.clear();
            }}
          />
        )}
      </dialog>
    </>,
    document.body,
  );
}
function BatchEditor(props: Props) {
  const { project, selected, clear, save } = props;

  const [days, move] = useState(0);
  const [owner, assign] = useState('');
  const [front, group] = useState('');
  const { next, error } = preview(project.tasks, { ids: selected, days, owner, front });
  const changed = next?.some((row, i) => display(row) !== display(project.tasks[i]!));
  function apply() {
    if (!next) return;
    save(next);
    clear();

    move(0);
    assign('');
    group('');
  }
  return (
    <div className="grid gap-3 text-sm">
      {selected.length > 0 && (
        <div className="flex flex-wrap items-end gap-3 rounded-xl bg-raised p-4">
          <label className="grid gap-1">
            Mover días
            <input
              type="number"
              min={-365}
              max={365}
              className={input + ' w-24'}
              value={days}
              onChange={(e) => move(Number(e.target.value))}
            />
          </label>
          <label className="grid gap-1">
            Responsable
            <input
              className={input}
              value={owner}
              onChange={(e) => assign(e.target.value)}
              placeholder="Conservar"
            />
          </label>
          <label className="grid gap-1">
            Frente
            <input
              className={input}
              value={front}
              onChange={(e) => group(e.target.value)}
              placeholder="Conservar"
            />
          </label>
        </div>
      )}
      {next && (
        <details>
          <summary>Guardar propuesta</summary>
          <SaveScenario project={project} update={props.update} rows={next} />
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      {next && (
        <>
          <ScenarioImpact tasks={project.tasks} next={next} />
          <Comparison tasks={project.tasks} next={next} selected={selected} />
        </>
      )}
      <div>
        <Button size="sm" disabled={!changed} onClick={apply}>
          Aplicar cambios
        </Button>
      </div>
    </div>
  );
}
