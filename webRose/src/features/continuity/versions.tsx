import { useState, useRef } from 'react';
import { compareRanges, displacement, type RangeRow, type Version } from '@rose/plan-review';
import { Button } from '@/shared/ui/button';
import { displayDate } from '@/shared/continuity/display';
import { start } from '@/shared/continuity/calendar';
import type { Activity } from '@/shared/continuity/project';
import type { ProgramProps } from './program';
import { lengthOf, reviseDates } from './plan';
import { usePage } from './window';
import { ScenarioImpact } from './scenario-impact';

function snapshot(tasks: Activity[]): RangeRow[] {
  return tasks.map((t) => ({
    id: t.id,
    title: t.title,
    from: start(t),
    due: t.due,
    duration: lengthOf(t),
    milestone: !!t.milestone,
  }));
}
export function SaveScenario({
  project,
  update,
  rows,
}: {
  project: ProgramProps['project'];
  update: ProgramProps['update'];
  rows: Activity[];
}) {
  const [name, set] = useState('');
  const [receipt, notify] = useState('');
  const list = project.planning?.scenarios ?? [];
  const duplicate = list.some((v) => v.name.toLowerCase() === name.trim().toLowerCase());
  function save() {
    const version = { name: name.trim(), created: new Date().toISOString(), dates: snapshot(rows) };
    update({ ...project, planning: { ...project.planning, scenarios: [version, ...list] } });
    notify(version.name + ' guardada. La agenda sigue igual.');
    set('');
  }
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <input
          className="min-w-0 grow rounded-control border border-line bg-canvas px-3"
          aria-label="Nombre de escenario"
          placeholder="Nombre de la versión"
          value={name}
          maxLength={100}
          onChange={(e) => {
            set(e.target.value);
            notify('');
          }}
        />
        <Button variant="secondary" disabled={!name.trim() || duplicate} onClick={save}>
          Guardar versión
        </Button>
      </div>
      {duplicate && <p role="alert">Ese nombre ya existe.</p>}
      {receipt && <p role="status">{receipt}</p>}
      <p className="text-sm text-muted">
        Solo se guardan fechas, duraciones e hitos. La versión queda en esta obra. Guardarla no
        modifica la agenda.
      </p>
    </div>
  );
}
function range(r?: RangeRow) {
  if (!r) return 'No incluida';
  if (r.duration === undefined) return displayDate(r.due) + ' · Solo fin';
  const duration = r.milestone ? 'Hito' : r.duration + ' d';
  if (!r.due) return 'Sin fecha · ' + duration;
  return (
    (r.from && r.from !== r.due ? displayDate(r.from) + ' – ' : '') +
    displayDate(r.due) +
    ' · ' +
    duration
  );
}
function extent(rows: RangeRow[]) {
  const dates = rows.flatMap((r) =>
    r.due ? [Date.parse(r.from || r.due), Date.parse(r.due)] : [],
  );
  return { start: Math.min(...dates), end: Math.max(...dates) };
}
function Lane({ row, axis }: { row?: RangeRow; axis: ReturnType<typeof extent> }) {
  if (!row?.due) return <div className="h-2" />;
  const day = 86400000;
  const span = axis.end - axis.start + day;
  const left = Date.parse(row.from || row.due);
  return (
    <div className="version-lane" aria-hidden>
      <span
        style={{
          marginLeft: ((left - axis.start) * 100) / span + '%',
          width: ((Date.parse(row.due) - left + day) * 100) / span + '%',
        }}
      />
    </div>
  );
}
function Compare({ left, right }: { left: Version; right: Version }) {
  const [only, toggle] = useState(true);
  const all = compareRanges(left.dates, right.dates);
  const diff = all.filter((row) => row.changed);
  const page = usePage(
    only ? diff : all,
    'Diferencias de fechas',
    JSON.stringify([left.name, right.name, only]),
  );
  const axis = extent([...left.dates, ...right.dates]);
  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>
          {diff.length} de {all.length} con cambios
        </strong>
        <label className="flex items-center justify-end gap-2">
          <input type="checkbox" checked={only} onChange={(e) => toggle(e.target.checked)} />
          Solo diferencias
        </label>
      </div>
      {page.controls}
      {page.items.map(({ id, label, before, after, delta }) => (
        <div className="version-row" key={id}>
          <div>
            <strong>{label}</strong>
            <span className="block text-muted">{displacement(delta)}</span>
          </div>
          <div className="grid gap-2">
            <Lane row={before} axis={axis} />
            <Lane row={after} axis={axis} />
          </div>
          <div>
            <p>{range(before)}</p>
            <p className="font-semibold">{range(after)}</p>
          </div>
        </div>
      ))}
    </section>
  );
}
function incompatibleStart(row: Activity, stored?: RangeRow) {
  return stored?.from !== undefined && stored.from !== start(row);
}
function restore(tasks: Activity[], version: Version) {
  const byId = new Map(version.dates.map((r) => [r.id, r]));
  try {
    const rows = tasks.map((t) => {
      const r = byId.get(t.id);
      if (!r) return t;
      return r.duration === undefined
        ? { ...t, due: r.due }
        : { ...t, due: r.due, duration: r.duration, milestone: r.milestone };
    });
    const next = reviseDates(rows, rows[0]!);
    for (const [i, row] of next.entries()) {
      if (row.due !== rows[i]!.due || incompatibleStart(row, byId.get(row.id)))
        throw Error('Las dependencias o el calendario actuales impiden restaurar estas fechas.');
      if (row.done && rangeChanged(row, tasks[i]!))
        throw Error('No se puede mover una actividad terminada: ' + row.title);
    }
    if (byId.size !== tasks.length || tasks.some((t) => !byId.has(t.id)))
      throw Error(
        'La lista de actividades cambió. Puedes comparar esta versión, pero no restaurarla en bloque.',
      );
    return { next, changed: next.some((row, i) => rangeChanged(row, tasks[i]!)) };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
function rangeChanged(a: Activity, b: Activity) {
  return a.due !== b.due || lengthOf(a) !== lengthOf(b);
}
type Props = ProgramProps & { save: (rows: Activity[]) => void };
function LegacyImpact({ tasks, version }: { tasks: Activity[]; version: Version }) {
  const dates = new Map(version.dates.map((r) => [r.id, r.due]));
  if (version.dates.some((r) => r.duration !== undefined)) return null;
  const rows = tasks.map((t) => ({ ...t, due: dates.get(t.id) ?? t.due }));
  return <ScenarioImpact tasks={tasks} next={rows} />;
}
function Publish({
  tasks,
  version,
  apply,
}: {
  tasks: Activity[];
  version: Version;
  apply: Props['save'];
}) {
  const [review, set] = useState('');
  const { next, changed, error } = restore(tasks, version);
  if (!next)
    return (
      <>
        <LegacyImpact tasks={tasks} version={version} />
        <p role="alert">{error}</p>
      </>
    );
  if (!changed) return null;
  const key = JSON.stringify([tasks, version]);
  if (review !== key) return <Button onClick={() => set(key)}>Revisar antes de aplicar</Button>;
  return (
    <div className="grid gap-2">
      <ScenarioImpact tasks={tasks} next={next} />
      <p>
        Se actualizarán las fechas y duraciones del programa y las agendas. Se conservan los
        responsables, los calendarios y los vínculos actuales.
      </p>
      <Button onClick={() => apply(next)}>Aplicar versión al programa</Button>
      <Button variant="secondary" onClick={() => set('')}>
        Cancelar aplicación
      </Button>
    </div>
  );
}
function VersionResult({
  left,
  right,
  tasks,
  apply,
}: {
  left?: Version;
  right: Version;
  tasks: Activity[];
  apply: Props['save'];
}) {
  return (
    <>
      <Compare left={left ?? { name: '', created: '', dates: snapshot(tasks) }} right={right} />
      {left ? (
        <p>Para aplicar cambios, elige el programa vigente como referencia.</p>
      ) : (
        <Publish tasks={tasks} version={right} apply={apply} />
      )}
    </>
  );
}
export function Versions({ project, update, save }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const list = project.planning?.scenarios ?? [];
  const [a, first] = useState('');
  const [b, second] = useState('');
  const left = list.find((v) => v.name === a);
  const right = list.find((v) => v.name === b);
  const [opened, show] = useState(false);
  function close() {
    ref.current?.close?.();
    show(false);
    first('');
    second('');
  }
  function choose(label: string, value: string, select: (v: string) => void) {
    return (
      <label className="grid gap-1 text-sm font-semibold">
        {label}
        <select
          className="w-full rounded-control border border-line bg-canvas px-2 font-normal"
          aria-label={label}
          value={value}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">
            {label === 'Comparar escenario' ? 'Elegir versión' : 'Programa vigente'}
          </option>
          {list.map((s) => (
            <option key={s.name} value={s.name}>
              {s.name} · {displayDate(s.created)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        aria-haspopup="dialog"
        onClick={() => {
          show(true);
          ref.current?.showModal?.();
        }}
      >
        Versiones{list.length ? ' · ' + list.length : ''}
      </Button>
      <dialog
        className="selection-dialog version-panel"
        ref={ref}
        aria-label="Versiones del programa"
        onCancel={close}
      >
        <header className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Versiones del programa</h2>
          <Button variant="ghost" onClick={close}>
            Salir
          </Button>
        </header>
        <div className="grid gap-5 text-sm">
          {opened && <SaveScenario project={project} update={update} rows={project.tasks} />}
          {!!list.length && (
            <div className="flex flex-wrap gap-3 border-t border-line pt-4">
              {choose('Referencia', a, first)}
              {choose('Comparar escenario', b, second)}
            </div>
          )}
          {right && (
            <VersionResult
              left={left}
              right={right}
              tasks={project.tasks}
              apply={(rows) => {
                save(rows);
                close();
              }}
            />
          )}
        </div>
      </dialog>
    </>
  );
}
