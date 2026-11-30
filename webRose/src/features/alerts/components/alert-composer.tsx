'use client';

import { useId, useState, type FormEvent } from 'react';
import { cn } from '@/shared/lib/cn';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';

const segments = [
  'Toda la obra',
  'Residencia de obra',
  'Superintendencia',
  'Cuadrillas y capataces',
  'Gerencia central',
];

const severities = [
  { value: 'critical', label: 'Crítica', detail: 'Interrumpe o bloquea el frente.' },
  { value: 'high', label: 'Alta', detail: 'Requiere decisión en el turno.' },
  { value: 'info', label: 'Informativa', detail: 'Contexto operativo del corte.' },
];

export function AlertComposer() {
  const fieldId = useId();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [segment, setSegment] = useState(segments[0]);
  const [severity, setSeverity] = useState('high');
  const [status, setStatus] = useState('');

  const ready = title.trim().length > 2 && message.trim().length > 5;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready) return;
    setStatus(
      'Vista previa local. No se envió ninguna alerta. La entrega requiere apiRose y dispositivos conectados.',
    );
  }

  return (
    <Card className="p-5" aria-labelledby="compositor-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="compositor-title" className="text-base font-semibold text-ink">
            Nueva alerta
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Composición y segmentación. El envío real está fuera de esta vista.
          </p>
        </div>
        <Badge tone="primary">Demo</Badge>
      </div>

      <form className="mt-4 flex flex-col gap-4" onSubmit={handleSubmit}>
        <div>
          <label htmlFor={`${fieldId}-title`} className="text-xs font-medium text-ink">
            Título
          </label>
          <input
            id={`${fieldId}-title`}
            name="alert-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={80}
            placeholder="Ej. Cierre de acceso norte…"
            className="mt-1.5 h-10 w-full rounded-control border border-control-line bg-raised px-3 text-base text-ink placeholder:text-muted/80 sm:text-sm"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={`${fieldId}-message`} className="text-xs font-medium text-ink">
              Mensaje
            </label>
            <span className="numeric font-mono text-[10px] text-muted">{message.length}/280</span>
          </div>
          <textarea
            id={`${fieldId}-message`}
            name="alert-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            maxLength={280}
            rows={4}
            placeholder="Instrucción breve para el segmento seleccionado…"
            className="mt-1.5 w-full resize-y rounded-control border border-control-line bg-raised px-3 py-2 text-base leading-relaxed text-ink placeholder:text-muted/80 sm:text-sm"
          />
        </div>

        <div>
          <label htmlFor={`${fieldId}-segment`} className="text-xs font-medium text-ink">
            Segmento
          </label>
          <select
            id={`${fieldId}-segment`}
            name="alert-segment"
            value={segment}
            onChange={(event) => setSegment(event.target.value)}
            className="mt-1.5 h-10 w-full rounded-control border border-control-line bg-raised px-3 text-sm text-ink"
          >
            {segments.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <fieldset>
          <legend className="text-xs font-medium text-ink">Severidad</legend>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {severities.map((item) => (
              <label
                key={item.value}
                className={cn(
                  'cursor-pointer rounded-control border px-2 py-2 text-center text-[11px] font-medium transition-colors duration-200 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
                  severity === item.value
                    ? 'border-focus bg-context text-on-context'
                    : 'border-control-line bg-surface text-muted hover:bg-raised',
                )}
              >
                <input
                  type="radio"
                  name="alert-severity"
                  value={item.value}
                  checked={severity === item.value}
                  onChange={(event) => setSeverity(event.target.value)}
                  className="sr-only"
                />
                {item.label}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
            {severities.find((item) => item.value === severity)?.detail}
          </p>
        </fieldset>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" icon="bell" disabled={!ready}>
            Revisar alerta
          </Button>
          <span className="text-[11px] text-muted">La entrega no está conectada.</span>
        </div>
        {status ? (
          <p
            role="status"
            className="rounded-control border border-info/25 bg-info-bg p-3 text-[11px] leading-relaxed text-info"
          >
            {status}
          </p>
        ) : null}
      </form>
    </Card>
  );
}
