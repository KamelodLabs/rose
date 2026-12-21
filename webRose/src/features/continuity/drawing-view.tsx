import { useState, useRef, type PointerEvent } from 'react';
import { Button } from '@/shared/ui/button';
import { AttachmentPhoto } from '@/shared/continuity/attachment';
import type { drawing, dwg } from './drawing';

export function DwgView({
  item,
  format = 'DWG',
}: {
  item: ReturnType<typeof dwg>;
  format?: string;
}) {
  const [failed, set] = useState(false);
  if (!item) return <p>Cabecera {format} no reconocida. Verifica el original.</p>;
  const preview = failed ? undefined : item.preview;
  return (
    <section className="space-y-3">
      <p>
        Cabecera {format} · {item.version}
      </p>
      {preview ? (
        <figure className="space-y-2">
          <AttachmentPhoto
            file={{ name: 'miniatura.png', image: true, data: preview.data }}
            onError={() => set(true)}
            alt={'Miniatura guardada dentro del ' + format}
            className="max-h-[50dvh] w-full rounded-control object-contain"
          />
          <figcaption>
            Miniatura incrustada · {preview.width} × {preview.height} px · Puede corresponder a una
            vista anterior.
          </figcaption>
        </figure>
      ) : (
        <p>Sin miniatura disponible.</p>
      )}
      <p>
        Para consultar capas, geometría y medidas, descarga el original y ábrelo en un visor{' '}
        {format === 'DWG' ? 'CAD' : 'de Revit'}.
      </p>
    </section>
  );
}
export function DxfView({ plan }: { plan: ReturnType<typeof drawing> }) {
  const [layer, choose] = useState('');
  const [zoom, scale] = useState(1);
  const [point, pan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  function start(e: PointerEvent<SVGSVGElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX - point.x, y: e.clientY - point.y };
  }
  function move(e: PointerEvent<SVGSVGElement>) {
    if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    pan({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y });
  }
  const items = plan.items.filter((item) => !layer || item.layer === layer);
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="min-w-0 max-w-full rounded-control border border-line bg-canvas p-2"
          aria-label="Capa del plano"
          value={layer}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Todas las capas</option>
          {plan.layers.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <Button
          variant="secondary"
          disabled={zoom <= 1}
          aria-label="Alejar plano"
          onClick={() => scale(zoom / 2)}
        >
          −
        </Button>
        <span>{zoom * 100}%</span>
        <Button
          variant="secondary"
          disabled={zoom >= 16}
          aria-label="Acercar plano"
          onClick={() => scale(zoom * 2)}
        >
          +
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            pan({ x: 0, y: 0 });
            scale(1);
          }}
        >
          Encuadrar
        </Button>
      </div>
      <div className="overflow-hidden rounded-control border border-line bg-raised">
        <svg
          role="img"
          aria-label="Geometría DXF en planta"
          viewBox={plan.frame}
          className="h-[48dvh] w-full touch-none cursor-grab text-ink active:cursor-grabbing"
          style={{
            transform: 'translate(' + point.x + 'px,' + point.y + 'px) scale(' + zoom + ')',
          }}
          onPointerDown={start}
          onPointerMove={move}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        >
          {items.map((item, i) => (
            <path
              key={i}
              d={item.path}
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
      </div>
      <p role="status">
        {items.length === 1 ? '1 entidad visible' : items.length + ' entidades visibles'} ·{' '}
        {plan.skipped === 1 ? '1 omitida' : plan.skipped + ' omitidas'}
      </p>
      <p className="text-muted">
        Vista 2D parcial de líneas, círculos y polilíneas rectas. Comprueba cotas, bloques y capas
        en el original antes de usarlo en obra.
      </p>
    </section>
  );
}
