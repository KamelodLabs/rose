'use client';

import { useId, useState, type FormEvent } from 'react';
import { promptSuggestions } from '@/shared/fixtures/demo-data';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';

export function PromptComposer() {
  const fieldId = useId();
  const [prompt, setPrompt] = useState('');
  const [status, setStatus] = useState('');

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (prompt.trim().length === 0) return;
    setStatus(
      'El asistente no está conectado. No se generó una respuesta. La consulta real requiere apiRose y el servicio de inteligencia.',
    );
  }

  return (
    <Card className="p-5" aria-labelledby="prompt-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="prompt-title" className="text-base font-semibold text-ink">
            Consultar la obra
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Composer de demostración. No hay generación de respuestas.
          </p>
        </div>
        <Badge tone="primary">Demo</Badge>
      </div>

      <form className="mt-4 flex flex-col gap-3" onSubmit={handleSubmit}>
        <label htmlFor={`${fieldId}-prompt`} className="sr-only">
          Consulta para el asistente
        </label>
        <textarea
          id={`${fieldId}-prompt`}
          name="assistant-prompt"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          rows={3}
          maxLength={320}
          placeholder="Pregunta sobre avance, riesgos o bitácora…"
          className="w-full resize-y rounded-control border border-control-line bg-raised px-3 py-2 text-base leading-relaxed text-ink placeholder:text-muted/80 sm:text-sm"
        />
        <div>
          <p className="text-[11px] font-medium text-muted">Consultas sugeridas</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {promptSuggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => setPrompt(suggestion)}
                className="rounded-full border border-control-line bg-surface px-2.5 py-1 text-left text-[10px] font-medium text-muted transition-colors duration-200 hover:bg-raised hover:text-ink"
              >
                {suggestion}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" icon="chart-line" disabled={prompt.trim().length === 0}>
            Enviar consulta
          </Button>
          <span className="text-[11px] text-muted">Sin conexión al servicio de IA.</span>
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
