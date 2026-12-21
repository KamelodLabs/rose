import { useRef, useState, type PointerEvent } from 'react';
import { shift } from '@/shared/continuity/calendar';
import type { Activity } from '@/shared/continuity/project';
import { type calculate, iso, ordinal, startOf, lengthOf } from './plan';

type Axis = ReturnType<typeof calculate>;
const format = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const label = (day: number) => format.format(new Date(iso(day)));
export function Ruler({ axis, zoom }: { axis: Axis; zoom: number }) {
  if (!axis.critical.size) return <>Calendario</>;
  const step = Math.max(1, Math.ceil(axis.span / (6 * zoom)));
  return (
    <div className="schedule-ruler" style={{ minWidth: zoom * 320 }}>
      {Array.from({ length: Math.ceil(axis.span / step) }, (_, i) => (
        <span key={i} style={{ left: (100 * i * step) / axis.span + '%' }}>
          {label(axis.start + i * step)}
        </span>
      ))}
    </div>
  );
}

type Props = {
  formatDay?: (day: number) => string;
  task: Activity;
  axis: Axis;
  readOnly?: boolean;
  edit: (t: Activity, proposal?: Activity) => void;
};
function change(task: Activity, delta: number, resize: boolean) {
  if (!resize) return { ...task, due: shift(task, iso(ordinal(task.due) + delta), 0) };
  const duration = Math.max(1, Math.min(3650, lengthOf(task) + delta));
  return { ...task, duration, due: shift(task, task.due, duration - lengthOf(task)) };
}
type Drag = { x: number; scale: number; resize: boolean };
function rangeLabel(task: Activity, formatDay: typeof label) {
  return task.due ? formatDay(startOf(task)) + ' – ' + formatDay(ordinal(task.due)) : 'Sin fecha';
}
export function TimelineBar({ task, axis, readOnly, edit, formatDay = label }: Props) {
  const moved = useRef(false);
  const drag = useRef<Drag | null>(null);
  const [preview, set] = useState<Activity>();
  const row = preview ?? task;
  const left = (n: number) => (100 * (n - axis.start)) / axis.span + '%';
  function begin(e: PointerEvent<HTMLButtonElement>) {
    moved.current = false;
    if (
      readOnly ||
      !task.due ||
      e.button !== 0 ||
      !(e.target instanceof HTMLElement) ||
      !e.target.closest('[data-bar]')
    )
      return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      x: e.clientX,
      scale: axis.span / e.currentTarget.clientWidth,
      resize: e.target.hasAttribute('data-end'),
    };
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d) return;
    const delta = Math.round((e.clientX - d.x) * d.scale);
    try {
      set(delta ? change(task, delta, d.resize) : undefined);
    } catch {
      set(undefined);
    }
  }
  function cancel() {
    drag.current = null;
    set(undefined);
  }
  function finish() {
    if (drag.current && preview) {
      moved.current = true;
      edit(task, preview);
    }
    cancel();
  }
  return (
    <button
      type="button"
      className="schedule-track"
      aria-label={'Editar fechas de ' + task.title}
      title={rangeLabel(task, formatDay)}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={finish}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if (e.key === 'Escape') cancel();
        if (readOnly || !task.due || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
        e.preventDefault();
        edit(task, change(task, e.key === 'ArrowRight' ? 1 : -1, e.shiftKey && !task.milestone));
      }}
      onClick={(e) => {
        if (!e.detail || !moved.current) edit(task);
      }}
    >
      {!task.due ? (
        readOnly ? (
          'Sin fecha'
        ) : (
          'Asignar fechas'
        )
      ) : (
        <>
          {task.baseline && (
            <span
              className="schedule-base"
              title={'Base: ' + task.baseline}
              style={{ left: left(ordinal(task.baseline) + 1) }}
            />
          )}
          <span
            data-bar=""
            data-critical={axis.critical.has(task.id)}
            data-blocked={task.blocked}
            data-milestone={!!task.milestone}
            style={{
              left: left(startOf(row)),
              width: row.milestone
                ? undefined
                : (100 * (ordinal(row.due) - startOf(row) + 1)) / axis.span + '%',
            }}
          >
            {!row.milestone && !readOnly && <span data-end="" />}
          </span>
          {preview && (
            <span className="schedule-tip">
              {formatDay(startOf(row))} – {formatDay(ordinal(row.due))} · {lengthOf(row)} d
            </span>
          )}
        </>
      )}
    </button>
  );
}
