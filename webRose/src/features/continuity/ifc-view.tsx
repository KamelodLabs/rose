import { useState, useRef, useEffect, useMemo, type PointerEvent } from 'react';
import { Button } from '@/shared/ui/button';
import type { Model, Part } from './ifc.worker';
import { marker, stage, type Camera } from './ifc-stage';

const home: Camera = { yaw: 0.62, pitch: 0.45, zoom: 1, extent: false, selected: 0, solo: false };
function useModel(data: string) {
  const [result, set] = useState<Model | null>();
  useEffect(() => {
    const worker = new Worker(new URL('./ifc.worker.ts', import.meta.url), { type: 'module' });
    function finish(value: Model | null) {
      clearTimeout(timer);
      worker.terminate();
      set(value);
    }
    const timer = setTimeout(() => finish(null), 45000);
    worker.onerror = () => finish(null);
    worker.onmessage = (event: MessageEvent<Model | null>) => finish(event.data);
    worker.postMessage(data);
    return () => {
      clearTimeout(timer);
      worker.terminate();
    };
  }, [data]);
  return result;
}
type Props = { model: Model; camera: Camera; change: (p: Partial<Camera>) => void };
function Viewport({ model, camera, change }: Props) {
  const view = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof stage> | null>(null);
  const drag = useRef<{ x: number; y: number; start: Camera } | undefined>(undefined);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const node = view.current!;
    try {
      renderer.current = stage(node, model.parts);
    } catch {
      queueMicrotask(() => fail(true));
    }
    return () => renderer.current?.dispose();
  }, [model]);
  useEffect(() => {
    const node = view.current!;
    if (!node) return;
    const draw = () => {
      const ratio = Math.min(2, window.devicePixelRatio);
      node.width = Math.round(node.clientWidth * ratio);
      node.height = Math.round(node.clientHeight * ratio);
      renderer.current?.render(camera);
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(node);
    return () => observer.disconnect();
  }, [camera]);
  function move(e: PointerEvent) {
    const d = drag.current;
    if (!d) return;
    change({
      yaw: d.start.yaw + (e.clientX - d.x) * 0.009,
      pitch: Math.max(-1.57, Math.min(1.57, d.start.pitch + (e.clientY - d.y) * 0.009)),
    });
  }
  function pick(e: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    drag.current = undefined;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) return;
    const b = e.currentTarget.getBoundingClientRect();
    const id = renderer.current?.hit(
      camera,
      (e.clientX - b.left) / b.width,
      (e.clientY - b.top) / b.height,
    );
    if (id) change({ selected: id });
  }
  if (failed)
    return <p>Vista 3D no disponible en este navegador. Consulta los elementos en la lista.</p>;
  return (
    <canvas
      className="block h-[42dvh] w-full touch-none cursor-grab rounded-control bg-raised active:cursor-grabbing"
      aria-label="Modelo IFC. Arrastra para girar o selecciona un elemento."
      ref={view}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, start: camera };
      }}
      onPointerMove={move}
      onPointerUp={pick}
      onPointerCancel={() => {
        drag.current = undefined;
      }}
      onWheel={(e) =>
        change({ zoom: Math.min(8, Math.max(0.3, camera.zoom * (e.deltaY > 0 ? 0.9 : 1.1))) })
      }
    />
  );
}
function Tools({ camera, change }: Props) {
  return (
    <div className="flex flex-wrap gap-1">
      <Button variant="secondary" size="sm" onClick={() => change({ yaw: camera.yaw - 0.4 })}>
        Girar
      </Button>
      <Button variant="secondary" size="sm" onClick={() => change({ pitch: Math.PI / 2, yaw: 0 })}>
        Planta
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => change({ zoom: Math.min(8, camera.zoom * 1.25) })}
      >
        Acercar
      </Button>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => change({ zoom: Math.max(0.3, camera.zoom * 0.8) })}
      >
        Alejar
      </Button>
      {!camera.solo && (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => change({ extent: !camera.extent, zoom: 1, selected: 0 })}
        >
          {camera.extent ? 'Centrar edificio' : 'Extensión completa'}
        </Button>
      )}
      <Button variant="ghost" size="sm" onClick={() => change(home)}>
        Restablecer
      </Button>
    </div>
  );
}
function PartInfo({
  item,
  camera,
  change,
}: {
  item: Part;
  camera: Camera;
  change: Props['change'];
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2">
      <div className="min-w-0 wrap-anywhere">
        <strong>{item.name || item.kind}</strong>
        <p>
          {item.kind} · #{item.id}
        </p>
        <p className="text-xs text-muted">{item.guid}</p>
      </div>
      <Button size="sm" onClick={() => change({ solo: !camera.solo, zoom: 1 })}>
        {camera.solo ? 'Mostrar conjunto' : 'Aislar elemento'}
      </Button>
      {item.properties?.length ? (
        <details className="w-full">
          <summary className="cursor-pointer py-2">
            Propiedades directas · {item.properties.length}
          </summary>
          <dl className="grid grid-cols-2 gap-x-4 wrap-anywhere">
            {item.properties.map(({ label, value }, i) => (
              <div key={i} className="border-t border-line py-2">
                <dt className="text-xs text-muted">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </details>
      ) : null}
    </div>
  );
}
function Viewer({ model }: { model: Model }) {
  const [camera, set] = useState(home);
  const parts = useMemo(
    () => Array.from(new Map(model.parts.map((p) => [p.id, p])).values()),
    [model],
  );
  const active = parts.find((p) => p.id === camera.selected);
  function change(patch: Partial<Camera>) {
    set((before) => ({ ...before, ...patch }));
  }
  const props = { model, camera, change };
  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>
          {model.schema} · {parts.length} elementos con malla
        </strong>
        <select
          aria-label="Elemento del modelo"
          className="max-w-full rounded-control border border-line bg-canvas p-2 sm:max-w-72"
          value={camera.selected}
          onChange={(e) =>
            change({
              selected: Number(e.target.value),
              solo: false,
              zoom: 1,
              extent: parts.some((p) => p.id === Number(e.target.value) && marker(p)),
            })
          }
        >
          <option value={0}>Seleccionar elemento</option>
          {parts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.kind} · {p.name} · #{p.id}
            </option>
          ))}
        </select>
      </div>
      <Viewport {...props} />
      <Tools {...props} />
      {active ? (
        <PartInfo item={active} camera={camera} change={change} />
      ) : (
        <p>Arrastra para girar. Toca el modelo para identificar y aislar un elemento.</p>
      )}
      <p className="text-xs text-muted">
        Vista local de geometría triangular · No incluye anotaciones ni comprueba la integridad del
        modelo. Propiedades simples, hasta 50 por elemento.
      </p>
    </section>
  );
}
export function IfcView({ data }: { data: string }) {
  const model = useModel(data);
  if (model === undefined)
    return <p role="status">Preparando geometría IFC en este dispositivo…</p>;
  if (!model?.parts.length)
    return (
      <p>No se pudo representar el modelo. Descarga el original para abrirlo en un visor IFC.</p>
    );
  return <Viewer model={model} />;
}
