import { useState } from 'react';
import type { Activity } from '@/shared/continuity/project';
import { shift, type Scenario } from '@/shared/continuity/calendar';
import { Button } from '@/shared/ui/button';
import { calculate, iso, reviseDates } from './plan';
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
function preview(tasks: Activity[], selection: Selection, snapshot?: Scenario) {
  try {
    const dates = new Map(snapshot?.dates.map((d) => [d.id, d.due]));
    const rows = snapshot
      ? tasks.map((t) => ({ ...t, due: dates.get(t.id) ?? t.due }))
      : tasks.map((t) => shifted(t, selection));
    const next = reviseDates(rows, rows[0]!);
    return { next };
  } catch (error) {
    return { error: (error as Error).message };
  }
}
const display = (t: Activity) =>
  [t.due || 'Sin fecha', t.owner, t.plan?.front].filter(Boolean).join(' · ');
export function Comparison({ tasks, next }: { tasks: Activity[]; next: Activity[] }) {
  const changes = next.flatMap((t, i) =>
    display(t) !== display(tasks[i]!) ? [{ before: tasks[i]!, after: t }] : [],
  );
  if (!changes.length)
    return <p className="text-sm text-muted">Sin cambios respecto al programa actual.</p>;
  return (
    <div className="max-h-60 overflow-y-auto text-sm" role="status">
      {changes.map(({ before, after }) => (
        <div key={before.id} className="grid gap-2 border-b border-line py-2 sm:grid-cols-3">
          <strong>{after.title}</strong>
          <span className="text-muted">{display(before)}</span>
          <span>→ {display(after)}</span>
        </div>
      ))}
    </div>
  );
}
export function ScenarioImpact({ tasks, next }: { tasks: Activity[]; next: Activity[] }) {
  const before = calculate(tasks),
    after = calculate(next);
  const changed = next.filter((t, i) => t.due !== tasks[i]?.due);
  const entered = next.filter((t) => after.critical.has(t.id) && !before.critical.has(t.id));
  const left = tasks.filter((t) => before.critical.has(t.id) && !after.critical.has(t.id));
  if (!changed.length) return null;
  return (
    <section className="rounded-control bg-raised p-3" aria-label="Impacto del escenario">
      <strong>
        {changed.length === 1
          ? '1 actividad con cambio de fecha'
          : changed.length + ' actividades con cambio de fecha'}
      </strong>
      <p>
        Fin de obra: {before.critical.size ? iso(before.end) : 'Sin fecha'} →{' '}
        {after.critical.size ? iso(after.end) : 'Sin fecha'}
      </p>
      {!!entered.length && <p>Entran en ruta crítica: {entered.map((t) => t.title).join(', ')}</p>}
      {!!left.length && <p>Salen de ruta crítica: {left.map((t) => t.title).join(', ')}</p>}
    </section>
  );
}
function SaveScenario({
  project,
  update,
  rows,
}: {
  project: Props['project'];
  update: Props['update'];
  rows: Activity[];
}) {
  const [name, set] = useState('');
  const list = project.planning?.scenarios ?? [];
  function save() {
    const dates = rows.map(({ id, due }) => ({ id, due }));
    const scenario = { dates, name: name.trim(), created: new Date().toISOString() };
    update({ ...project, planning: { ...project.planning, scenarios: [scenario, ...list] } });
    set('');
  }
  return (
    <div className="flex flex-wrap gap-2">
      <input
        className={input}
        aria-label="Nombre de escenario"
        placeholder="Nombre del escenario"
        value={name}
        onChange={(e) => set(e.target.value)}
      />
      <Button
        size="sm"
        variant="secondary"
        disabled={!name.trim() || list.some((s) => s.name === name.trim())}
        onClick={save}
      >
        Guardar fechas
      </Button>
    </div>
  );
}
function scenarioState(project: Props['project'], name: string, selection: Selection) {
  const scenarios = project.planning?.scenarios ?? [];
  const snapshot = scenarios.find((s) => s.name === name);
  const { next, error } = preview(project.tasks, selection, snapshot);
  const changed = next?.some((row, i) => display(row) !== display(project.tasks[i]!));
  return {
    scenarios,
    snapshot,
    next,
    error,
    changed,
    applyLabel: snapshot ? 'Aplicar fechas del escenario' : 'Aplicar a ' + selection.ids.length,
    scenarioLabel: scenarios.length
      ? 'Comparar fechas'
      : selection.ids.length
        ? 'Guardar propuesta'
        : 'Guardar fechas actuales',
    canCompare: scenarios.length > 0 || project.tasks.some((t) => t.due),
    showPreview: !!snapshot || selection.ids.length > 0,
  };
}
export function Batch(props: Props) {
  const { project, selected, clear, save } = props;
  const [name, select] = useState('');
  const [days, move] = useState(0);
  const [owner, assign] = useState('');
  const [front, group] = useState('');
  const {
    scenarios,
    snapshot,
    next,
    error,
    changed,
    showPreview,
    applyLabel,
    scenarioLabel,
    canCompare,
  } = scenarioState(project, name, {
    ids: selected,
    days,
    owner,
    front,
  });
  function apply() {
    if (!next) return;
    save(next);
    clear();
    select('');
    move(0);
    assign('');
    group('');
  }
  return (
    <div className="grid gap-3 text-sm">
      {selected.length > 0 && !snapshot && (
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
          <Button size="sm" variant="ghost" onClick={clear}>
            Limpiar selección
          </Button>
        </div>
      )}
      {canCompare && (
        <details className="text-sm">
          <summary className="cursor-pointer">{scenarioLabel}</summary>
          <div className="grid gap-2 py-2">
            <p className="text-muted">
              Compara versiones bajo las dependencias y calendarios actuales. Guardar no cambia el
              programa.
            </p>
            {next && <SaveScenario project={project} update={props.update} rows={next} />}
            {Boolean(scenarios.length) && (
              <select
                value={name}
                aria-label="Comparar escenario"
                className={input}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">Programa actual</option>
                {scenarios.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name} · {s.created.slice(0, 10)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </details>
      )}
      {showPreview && (
        <>
          {snapshot && (
            <div>
              Comparando con {snapshot.name}{' '}
              <Button size="sm" variant="ghost" onClick={() => select('')}>
                Salir
              </Button>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          {next && (
            <>
              <ScenarioImpact tasks={project.tasks} next={next} />
              <Comparison tasks={project.tasks} next={next} />
            </>
          )}
          <div>
            <Button size="sm" disabled={!changed} onClick={apply}>
              {applyLabel}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
