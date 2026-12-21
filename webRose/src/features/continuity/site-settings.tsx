'use client';
import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import type { SharedProject } from '@/shared/continuity/project';
import { displayDate } from '@/shared/continuity/display';
type Props = {
  project: SharedProject;
  others: string[];
  save: (p: SharedProject) => void;
  close: () => void;
};
const fields = {
  name: 'Nombre de la obra',
  organization: 'Organización',
  location: 'Ubicación',
  stage: 'Etapa',
};
const data = (p: SharedProject) => JSON.stringify([p.id, p.name, p.site]);
export function SiteSettings({ project: p, others, save, close }: Props) {
  const [baseline] = useState(() => data(p));
  const [name, set] = useState(p.name);
  const [archived, archive] = useState(!!p.site?.archived);
  const stale = baseline !== data(p);
  const duplicate = others.some((t) => t.toLowerCase() === name.trim().toLowerCase());
  const error = stale
    ? 'La ficha cambió en otro dispositivo. Vuelve a abrirla para revisar los cambios.'
    : duplicate
      ? 'Ya existe una obra con este nombre.'
      : '';
  return (
    <form
      className="min-h-0 overflow-auto grid gap-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (error || !name.trim()) return;
        const form = new FormData(e.currentTarget);
        const read = (k: string) => String(form.get(k) ?? '').trim();
        save({
          ...p,
          name: name.trim(),
          site: {
            organization: read('organization'),
            location: read('location'),
            stage: read('stage'),
            archived,
            changed: new Date().toISOString(),
          },
        });
      }}
    >
      <div>
        <h3 className="text-lg font-semibold">Ficha de obra</h3>
        <p className="text-sm text-muted">
          {p.tasks.length} actividades · {p.reports.length} reportes
        </p>
      </div>
      {Object.entries(fields).map(([key, label]) => (
        <label key={key} className="grid gap-1 text-sm font-medium">
          {label}
          <input
            className="w-full min-w-0 rounded-control border border-line bg-canvas p-2 text-base"
            name={key}
            maxLength={150}
            required={key === 'name'}
            {...(key === 'name'
              ? {
                  value: name,
                  onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value),
                }
              : { defaultValue: p.site?.[key as 'organization' | 'location' | 'stage'] ?? '' })}
          />
        </label>
      ))}
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5"
          checked={archived}
          onChange={(e) => archive(e.target.checked)}
        />
        Archivar obra
      </label>
      <p className="text-sm text-muted">
        Las obras archivadas siguen disponibles en Archivadas para todo el equipo. Puedes volver a
        activarlas desde esta ficha.
      </p>
      {p.site && (
        <p className="text-xs text-muted">Último cambio · {displayDate(p.site.changed)}</p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={close}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!!error || !name.trim()}>
          Guardar ficha
        </Button>
      </div>
    </form>
  );
}
