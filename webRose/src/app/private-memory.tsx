'use client';
import { useState } from 'react';
import { Button } from '@/shared/ui/button';

function read(key: string) {
  try {
    return localStorage.getItem(key) ?? '';
  } catch {
    return null;
  }
}

export function usePrivateMemory(site?: { id: string }, restricted?: boolean) {
  const [request, open] = useState<{ text: string; task: string }>();
  function capture(prompt: string, task: string) {
    if (restricted || !site) return false;
    const match = prompt
      .trim()
      .match(
        /^(?:(?:dosp|por favor)[, ]+)*(?:recuerda que|memoriza|guarda en (?:tu |mi )?memoria|anota en (?:tu |mi )?memoria)\b[:, ]*([\s\S]*)/i,
      );
    if (match) open({ text: match[1]!.trim(), task });
    else if (
      /^[¿ ]*(?:qu[eé] recuerdas|mi memoria|ver memoria|olvida mi memoria)\b/i.test(prompt.trim())
    )
      open({ text: '', task });
    else return false;
    return true;
  }
  return { request, open, capture };
}

export function MemoryEditor({
  site,
  title,
  request,
  close,
}: {
  site: string;
  title: string;
  request: { text: string; task: string };
  close: () => void;
}) {
  const key = 'dosp.memo:' + JSON.stringify([site, request.task]);
  const [saved, remember] = useState(() => read(key));
  const [draft, edit] = useState(() => [saved, request.text].filter(Boolean).join('\n'));
  const [error, warn] = useState('');
  const [forget, ask] = useState(false);

  function save(next: string) {
    const current = read(key);
    if (current !== saved) {
      remember(current);
      ask(false);
      warn('La memoria cambió en otra pestaña. Compara las notas antes de guardar.');
      return;
    }
    try {
      if (next) localStorage.setItem(key, next);
      else localStorage.removeItem(key);
      close();
    } catch {
      warn('No se pudo guardar. Revisa el almacenamiento del navegador.');
    }
  }
  return (
    <dialog
      ref={(node) => {
        if (node && !node.open) {
          if (node.showModal) node.showModal();
          else node.open = true;
        }
      }}
      onCancel={close}
      aria-label="Memoria personal"
      className="fixed inset-0 m-auto max-h-[85dvh] w-[min(30rem,94vw)] rounded-2xl border border-line bg-canvas p-6 text-ink shadow-lg backdrop:bg-black/30"
    >
      <div className="grid gap-4 text-sm">
        <header>
          <h2 className="text-lg font-semibold">Memoria personal</h2>
          <p className="break-words text-muted">{title}</p>
        </header>
        <p>
          Solo en este navegador. Puedes consultar estas notas con «¿Qué recuerdas?». No se incluyen
          en los informes ni se envían al equipo.
        </p>
        <label>
          Notas privadas
          <textarea
            autoFocus
            rows={6}
            className="mt-2 block w-full rounded-control border border-line bg-raised p-3"
            value={draft}
            onChange={(e) => {
              edit(e.target.value);
              ask(false);
            }}
          />
        </label>
        {saved === null && <p role="alert">Almacenamiento local no disponible.</p>}
        {error && (
          <div role="alert">
            {error}
            <p className="whitespace-pre-wrap break-words">{saved}</p>
          </div>
        )}
        {forget && <p role="alert">Se borrarán las notas de {title} en este navegador.</p>}
        <footer className="flex flex-wrap gap-2">
          {forget ? (
            <Button onClick={() => save('')}>Confirmar borrado</Button>
          ) : (
            <Button
              disabled={!draft.trim() || saved === null || saved === draft.trim()}
              onClick={() => save(draft.trim())}
            >
              Guardar notas
            </Button>
          )}
          <Button variant="secondary" onClick={close}>
            Cancelar
          </Button>
          {saved && !forget && (
            <Button variant="secondary" onClick={() => ask(true)}>
              Borrar notas
            </Button>
          )}
        </footer>
      </div>
    </dialog>
  );
}
