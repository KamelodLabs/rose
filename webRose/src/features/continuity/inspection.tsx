import { useState } from 'react';
import { templates, outcomes, review, inspect, type Check } from '@rose/plan-review/inspection';
import { Button } from '@/shared/ui/button';
import type { Thread } from '@/shared/continuity/coordination';
import type { Access } from './coordination';
export function Points() {
  const [value, set] = useState('');
  return (
    <fieldset className="grid w-full gap-2">
      <legend className="font-semibold">Puntos de revisión</legend>
      <div className="flex flex-wrap gap-2">
        {Object.entries(templates).map(([name, items]) => (
          <Button
            type="button"
            key={name}
            size="sm"
            variant="secondary"
            onClick={() =>
              set([...new Set([...value.split('\n').filter(Boolean), ...items])].join('\n'))
            }
          >
            {name}
          </Button>
        ))}
      </div>
      <label className="grid gap-1 text-sm">
        Un punto por línea
        <textarea
          name="checks"
          rows={3}
          className="rounded-control border border-line bg-canvas p-2"
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      </label>
    </fieldset>
  );
}
export function Inspection({ thread, project, member, update }: Access & { thread: Thread }) {
  const points = review(thread);
  const [notes, set] = useState<Record<number, string>>({});
  if (!points.length) return null;
  function mark(check: Check) {
    const event = inspect(
      thread,
      check,
      member?.name ?? 'Supervisión web',
      notes[check.index] ?? '',
    );
    if (!event) return;
    update({
      ...project,
      threads: project.threads?.map((t) =>
        t.id === thread.id ? { ...t, events: [...t.events, event] } : t,
      ),
    });
    set({ ...notes, [check.index]: '' });
  }
  const editable = !member || member.role === 'reviewer';
  return (
    <section className="grid gap-3 rounded-control border border-line p-3">
      <h4 className="font-semibold wrap-anywhere">{thread.events[0]?.note}</h4>
      <strong className="text-sm text-muted">
        Revisión · {points.filter((r) => r.result).length} de {points.length}
      </strong>
      {points.map(({ label, index, result, locked }) => (
        <fieldset className="grid min-w-0 gap-2 border-t border-line" key={index}>
          <legend className="py-2 text-sm">
            {label} · <strong>{result ?? 'Pendiente'}</strong>
          </legend>
          {editable && !locked && (
            <>
              <input
                aria-label={'Motivo de ' + label}
                placeholder="Motivo para Falla o No aplica"
                value={notes[index] ?? ''}
                onChange={(e) => set({ ...notes, [index]: e.target.value })}
                className="min-w-0 rounded-control border border-line bg-canvas p-2 text-sm"
              />
              <div className="flex flex-wrap gap-2">
                {outcomes.map((o) => (
                  <Button
                    key={o}
                    size="sm"
                    variant={o === result ? 'primary' : 'secondary'}
                    disabled={o === result || (o !== 'Cumple' && !notes[index]?.trim())}
                    onClick={() => mark({ index, result: o })}
                  >
                    {o}
                  </Button>
                ))}
              </div>
            </>
          )}
        </fieldset>
      ))}
    </section>
  );
}
