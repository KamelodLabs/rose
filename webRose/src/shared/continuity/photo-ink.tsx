import { useRef, useState, type PointerEvent } from 'react';
import type { Mark } from './project';
type Point = Mark['points'][number];
function point(e: PointerEvent<SVGSVGElement>): Point {
  const rect = e.currentTarget.getBoundingClientRect();
  const clamp = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 10000);
  return [clamp((e.clientX - rect.x) / rect.width), clamp((e.clientY - rect.y) / rect.height)];
}
export function PhotoInk({
  ratio,
  marks,
  draw,
}: {
  ratio: number;
  marks: Mark[];
  draw?: (points: Point[]) => void;
}) {
  const active = useRef<number | null>(null);
  const [line, render] = useState<Point[]>([]);
  const stroke = useRef<Point[]>([]);
  function set(points: Point[]) {
    stroke.current = points;
    render(points);
  }
  function append(point: Point) {
    const last = stroke.current.at(-1);
    if (
      !last ||
      stroke.current.length >= 512 ||
      Math.hypot(point[0] - last[0], point[1] - last[1]) < 20
    )
      return;
    set([...stroke.current, point]);
  }

  function start(e: PointerEvent<SVGSVGElement>) {
    if (!draw || active.current !== null || e.button !== 0) return;
    active.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    set([point(e)]);
  }
  function finish(e: PointerEvent<SVGSVGElement>) {
    if (active.current !== e.pointerId) return;
    active.current = null;
    if (stroke.current.length) draw?.(stroke.current);
    set([]);
  }
  const paths = marks.map((mark) => mark.points);
  if (line.length) paths.push(line);
  return (
    <svg
      aria-label="Marcas sobre la fotografía"
      className="absolute inset-0 m-auto"
      viewBox={'0 0 ' + 10000 * ratio + ' 10000'}
      style={{
        width: 'min(100cqw, ' + ratio * 100 + 'cqh)',
        height: 'min(100cqh, ' + 100 / ratio + 'cqw)',
        pointerEvents: draw ? 'auto' : 'none',
        touchAction: 'none',
        cursor: 'crosshair',
      }}
      onPointerDown={start}
      onPointerMove={(e) => {
        if (e.pointerId !== active.current) return;
        const next = point(e);
        append(next);
      }}
      onPointerUp={finish}
      onLostPointerCapture={() => {
        active.current = null;
        set([]);
      }}
      onPointerCancel={() => {
        active.current = null;
        set([]);
      }}
    >
      {paths.map((path, i) => (
        <g key={i} fill="none" strokeLinejoin="round" strokeLinecap="round">
          {[
            ['#171717', 90],
            ['#ffcc20', 50],
          ].map(([color, width]) =>
            path.length === 1 ? (
              <circle
                key={color}
                cx={path[0]![0] * ratio}
                cy={path[0]![1]}
                r={300}
                stroke={String(color)}
                strokeWidth={width}
              />
            ) : (
              <polyline
                key={color}
                points={path.map(([x, y]) => [x * ratio, y].join(',')).join(' ')}
                stroke={String(color)}
                strokeWidth={width}
              />
            ),
          )}
        </g>
      ))}
    </svg>
  );
}
