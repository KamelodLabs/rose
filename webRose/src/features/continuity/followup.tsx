import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/shared/ui/button';
import type { Thread } from '@/shared/continuity/coordination';
import type { Access } from './coordination';
export function Followup({ thread, project, update }: Access & { thread: Thread }) {
  const [active, show] = useState(false);
  const [title, set] = useState(thread.events[0]!.note.replace(/@\S+\s*/g, '').trim());
  if (thread.activity)
    return (
      <Link className="underline" href={'/programa#' + thread.activity}>
        Abrir actividad vinculada
      </Link>
    );
  if (!active)
    return (
      <Button size="sm" variant="ghost" onClick={() => show(true)}>
        Proponer tarea con Dosp
      </Button>
    );
  function create() {
    const activity = crypto.randomUUID();
    update({
      ...project,
      tasks: [
        ...project.tasks,
        {
          title: title.trim(),
          due: thread.due || '',
          blocked: false,
          id: activity,
          owner: thread.owner,
        },
      ],
      threads: project.threads!.map((t) => (t === thread ? { ...t, activity } : t)),
    });
  }
  const duplicate = project.tasks.some((t) => t.title.toLowerCase() === title.trim().toLowerCase());
  return (
    <div className="grid gap-2 rounded-control bg-raised p-3">
      <label>
        Dosp · {thread.owner} · {thread.due || 'Sin fecha'}
        <input
          value={title}
          className="block w-full rounded-control border border-line bg-canvas p-2"
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {duplicate && <span>Ya existe una actividad con ese nombre.</span>}
      <div className="flex gap-2">
        <Button size="sm" disabled={!title.trim() || duplicate} onClick={create}>
          Crear actividad
        </Button>
        <Button size="sm" variant="ghost" onClick={() => show(false)}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
