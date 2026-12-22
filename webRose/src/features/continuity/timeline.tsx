import { useRef, useState, type PointerEvent } from 'react';
import { shift, drawRange } from '@/shared/continuity/calendar';
import type { Activity } from '@/shared/continuity/project';
import { type calculate, iso, ordinal, startOf, lengthOf } from './plan';

type Axis = ReturnType<typeof calculate>;
const format = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const label = (day: number) => format.format(new Date(iso(day)));

const month = new Intl.DateTimeFormat('es-MX', {
  month: 'short',

  timeZone: 'UTC',
});
function ticks(axis: Axis, zoom: number) {
  const marks = [axis.start];
  if (axis.span > 4000) {
    const stride = Math.ceil(axis.span / (8 * zoom));
    for (let day = axis.start + stride; day <= axis.end; day += stride) marks.push(day);
    return marks;
  }
  const unit = zoom === 4 ? 1 : zoom === 2 ? 7 : Math.ceil(axis.span / 8);
  const monthly = zoom === 1 && axis.span > 65;
  for (let day = axis.start + 1; day <= axis.end; day++) {
    const d = new Date(day * 86400000);
    if (
      monthly
        ? d.getUTCDate() === 1
        : unit === 7
          ? d.getUTCDay() === 1
          : (day - axis.start) % unit === 0
    )
      marks.push(day);
  }
  return marks;
}
export function scaleStyle(axis: Axis, zoom: number, today: string) {
  if (!axis.critical.size) return {};
  const marks = ticks(axis, zoom);
  const percent = (day: number) => (100 * (day - axis.start)) / axis.span + '%';
  const lines = marks
    .map(
      (day) =>
        'transparent ' +
        percent(day) +
        ', var(--line) ' +
        percent(day) +
        ' calc(' +
        percent(day) +
        ' + 1px), transparent 0',
    )
    .join(', ');
  return {
    '--calendar-lines': 'linear-gradient(to right, ' + lines + ')',
    '--today': percent(ordinal(today) + 0.5),
  } as React.CSSProperties;
}
export function Ruler({ axis, zoom }: { axis: Axis; zoom: number }) {
  if (!axis.critical.size) return <>Calendario</>;
  const marks = ticks(axis, zoom);
  const monthly = zoom === 1 && axis.span > 65;
  const width = zoom === 4 ? 34 : 70;
  return (
    <div className="schedule-ruler" style={{ minWidth: Math.max(320, marks.length * width) }}>
      {marks.map((day, i) => {
        const d = new Date(day * 86400000);
        const part = ((marks[i + 1] ?? axis.end + 1) - day) / axis.span;
        const text = monthly ? (
          <>
            {month.format(d)}
            {part * marks.length > 0.8 && ' ' + String(d.getUTCFullYear()).slice(-2)}
          </>
        ) : zoom === 4 ? (
          <b>
            {d.getUTCDate()}
            <small className="block">
              {d.toLocaleDateString('es-MX', { month: 'short', timeZone: 'UTC' })}
            </small>
          </b>
        ) : (
          label(day)
        );
        return (
          <span
            key={day}
            title={iso(day)}
            style={{
              left: (100 * (day - axis.start)) / axis.span + '%',
              width: part * 100 + '%',
              overflow: 'hidden',
            }}
          >
            {part * marks.length > 0.48 && text}
          </span>
        );
      })}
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
type Drag = { anchor?: number; x: number; scale: number; resize: boolean };
function rangeLabel(task: Activity, formatDay: typeof label) {
  return task.due ? formatDay(startOf(task)) + ' – ' + formatDay(ordinal(task.due)) : 'Sin fecha';
}
function barName(row: Activity, readOnly: Props['readOnly']) {
  if (row.due) return 'Editar fechas de ' + row.title;
  return (readOnly ? 'Sin fecha' : 'Asignar fechas') + ' · ' + row.title;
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
      (!task.due && !axis.critical.size) ||
      e.button !== 0 ||
      !(e.target instanceof HTMLElement) ||
      (task.due && !e.target.closest('[data-bar]'))
    )
      return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      anchor: task.due
        ? undefined
        : Math.floor(
            axis.start +
              (axis.span * (e.clientX - e.currentTarget.getBoundingClientRect().left)) /
                e.currentTarget.clientWidth,
          ),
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
      if (d.anchor !== undefined) {
        const end = Math.max(axis.start, Math.min(axis.end, d.anchor + delta));
        set(
          delta
            ? drawRange(task, iso(Math.min(d.anchor, end)), iso(Math.max(d.anchor, end)))
            : undefined,
        );
      } else set(delta ? change(task, delta, d.resize) : undefined);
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
      aria-label={barName(row, readOnly)}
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
      {!row.due ? (
        readOnly ? (
          'Sin fecha'
        ) : (
          <span className="draw-hint">Asignar fechas</span>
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
            <span
              className="schedule-tip"
              style={{ left: 'clamp(0px, ' + left(startOf(row)) + ', max(0px, 100% - 12rem))' }}
            >
              {formatDay(startOf(row))} – {formatDay(ordinal(row.due))} · {lengthOf(row)} d
            </span>
          )}
        </>
      )}
    </button>
  );
}
