import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import type { Activity, SharedProject } from '@/shared/continuity/project';
import { progress, type PlanFields, type View } from '@/shared/continuity/calendar';
import type { ProgramProps } from './program';
const input =
  'min-w-0 max-w-full rounded-control border border-line bg-canvas px-3 py-2 text-sm text-ink';
const label = 'grid min-w-0 gap-1 text-xs text-muted';

type Editor = { draft: Activity; patch: (data: Partial<Activity>) => void };
export function Settings({ draft, patch }: Editor) {
  const plan = draft.plan ?? {};
  function change(value: Partial<PlanFields>) {
    patch({ plan: { ...plan, ...value } });
  }
  return (
    <>
      <label className={label}>
        Frente / desglose
        <input
          className={input}
          placeholder="Estructura / Nivel 1"
          value={plan.front ?? ''}
          onChange={(e) => change({ front: e.target.value })}
        />
      </label>
      <label className={label}>
        Calendario
        <select
          className={input}
          value={plan.calendar ?? 7}
          onChange={(e) => change({ calendar: Number(e.target.value) as 5 | 6 | 7 })}
        >
          <option value={7}>Todos los días</option>
          <option value={6}>Lunes a sábado</option>
          <option value={5}>Lunes a viernes</option>
        </select>
      </label>
      {!draft.milestone && (
        <div className="grid grid-cols-2 gap-2">
          <label className={label}>
            Meta física
            <input
              className={input}
              type="number"
              step="any"
              min={0.000001}
              value={plan.quantity ?? ''}
              onChange={(e) =>
                change({ quantity: e.target.value ? Number(e.target.value) : undefined })
              }
            />
          </label>
          <label className={label}>
            Unidad
            <input
              list="plan-units"
              className={input}
              required={!!plan.quantity}
              value={plan.unit ?? ''}
              onChange={(e) => change({ unit: e.target.value })}
            />
          </label>
          <datalist id="plan-units">
            {['m²', 'm³', 'm', 'kg', 't', 'pza', 'h', '%'].map((u) => (
              <option key={u}>{u}</option>
            ))}
          </datalist>
        </div>
      )}
    </>
  );
}
export function Predecessors({ tasks, draft, patch }: Editor & { tasks: Activity[] }) {
  const [q, filter] = useState('');
  const available = tasks.filter(
    (t) => t.id !== draft.id && t.title.toLowerCase().includes(q.toLowerCase()),
  );
  const active = draft.after ?? [];
  function toggle(id: string) {
    patch({ after: active.includes(id) ? active.filter((x) => x !== id) : [...active, id] });
  }
  return (
    <fieldset className="max-h-48 overflow-auto text-sm">
      <legend className="mb-2 text-xs text-muted">Depende de · desfase en días laborables</legend>
      {tasks.length > 6 && (
        <input
          className={input}
          aria-label="Buscar predecesora"
          placeholder="Buscar actividad"
          value={q}
          onChange={(e) => filter(e.target.value)}
        />
      )}
      {!available.length && (
        <p className="text-xs text-muted">Sin otras actividades disponibles.</p>
      )}
      {available.map((t) => (
        <div className="flex items-center gap-2 py-1" key={t.id}>
          <label className="flex grow gap-2">
            <input type="checkbox" checked={active.includes(t.id)} onChange={() => toggle(t.id)} />
            {t.title}
          </label>
          {active.includes(t.id) && (
            <input
              type="number"
              aria-label={'Desfase de ' + t.title}
              min={-365}
              max={365}
              value={draft.plan?.lags?.[t.id] ?? 0}
              className={input + ' w-20'}
              onChange={(e) =>
                patch({
                  plan: {
                    ...draft.plan,
                    lags: { ...draft.plan?.lags, [t.id]: Number(e.target.value) },
                  },
                })
              }
            />
          )}
        </div>
      ))}
    </fieldset>
  );
}
const pct = (n: number | null) => (n === null ? 'Sin datos' : n + ' %');
export function Progress({
  project,
  task,
  today,
}: {
  project: SharedProject;
  task: Activity;
  today: string;
}) {
  const { planned, actual, quantity, unit } = progress(project, task, today);
  const achieved = task.done
    ? 'Terminada'
    : actual === null
      ? 'Sin medición'
      : pct(actual) + ' · ' + quantity + ' ' + unit;
  return (
    <span className="grid gap-0.5 text-xs tabular-nums text-muted">
      <span>Plan {pct(planned)}</span>
      <span>Real {achieved}</span>
      {task.baseline && <span>Base {task.baseline}</span>}
    </span>
  );
}
export function groups(rows: Activity[]) {
  const fronts = new Map<string, Activity[]>();
  for (const t of rows) {
    const key =
      t.plan?.front
        ?.split('/')
        .map((s) => s.trim())
        .filter(Boolean)
        .join(' / ') || '';
    const group = fronts.get(key) ?? [];
    group.push(t);
    fronts.set(key, group);
  }
  return [...fronts].sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }));
}
type Settings = ProgramProps & { view: Omit<View, 'name'>; restore: (v: View) => void };
function hasFilter(view: Settings['view']) {
  return !!view.query || view.filter !== 'Todas';
}
export function Views({ project, update, readOnly, view, restore }: Settings) {
  const [name, set] = useState('');
  const views = project.planning?.views ?? [];
  if (!views.length && (readOnly || !hasFilter(view))) return null;
  const duplicate = views.some((v) => v.name === name.trim());
  function save() {
    update({
      ...project,
      planning: { ...project.planning, views: [...views, { ...view, name: name.trim() }] },
    });
    set('');
  }
  return (
    <details className="text-sm">
      <summary className="cursor-pointer py-2">
        {views.length ? 'Mis vistas' : 'Guardar filtro'}
      </summary>
      <div className="flex flex-wrap items-center gap-2 py-2">
        {views.map((v) => (
          <Button key={v.name} size="sm" variant="secondary" onClick={() => restore(v)}>
            {v.name}
          </Button>
        ))}
        {!readOnly && (
          <>
            <input
              className={input}
              aria-label="Nombre de vista"
              value={name}
              placeholder="Nombre de esta vista"
              onChange={(e) => set(e.target.value)}
            />
            <Button
              variant="secondary"
              size="sm"
              disabled={!name.trim() || duplicate}
              onClick={save}
            >
              Guardar vista
            </Button>
            {duplicate && <span>Elige otro nombre.</span>}
          </>
        )}
      </div>
    </details>
  );
}

type History = { current: string; back: Activity[][]; forward: Activity[][] };
const fingerprint = (tasks: Activity[]) => JSON.stringify(tasks);
export function useHistory({ project, update }: ProgramProps) {
  const tasks = project.tasks;
  const [history, set] = useState<History>();
  const current = fingerprint(tasks);
  const active = history?.current === current ? history : { current, back: [], forward: [] };
  function move(rows: Activity[], back: Activity[][], forward: Activity[][]) {
    set({ current: fingerprint(rows), back: back.slice(-30), forward });
    update({ ...project, tasks: rows });
  }
  function save(rows: Activity[]) {
    const back = tasks.length === rows.length ? [...active.back, tasks] : [];
    move(rows, back, []);
  }
  function undo() {
    const rows = active.back.at(-1);
    if (rows) move(rows, active.back.slice(0, -1), [...active.forward, tasks]);
  }
  function redo() {
    const rows = active.forward.at(-1);
    if (rows) move(rows, [...active.back, tasks], active.forward.slice(0, -1));
  }
  return {
    save,
    undo: active.back.length ? undo : undefined,
    redo: active.forward.length ? redo : undefined,
  };
}
