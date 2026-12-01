'use client';

import { useId, useState } from 'react';
import { Icon } from '@/shared/ui/icon';

type ProjectOption = { id: string; name: string };

/**
 * The active project as its name and a chevron, for the top bar. A transparent native select lies
 * over the text, so it opens the platform's picker and keeps its label while the text stays as wide
 * as the name.
 */
export function ProjectSwitcher({ projects }: { projects: ProjectOption[] }) {
  const id = useId();
  const [selected, setSelected] = useState(projects[0]?.id ?? '');
  const current = projects.find((project) => project.id === selected);
  return (
    <div className="relative inline-flex h-8 min-w-0 max-w-[11rem] items-center gap-1 rounded-full pl-2.5 pr-2 text-[13.5px] font-medium text-ink transition-colors duration-200 hover:bg-raised has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus sm:max-w-[16rem]">
      <label htmlFor={id} className="sr-only">
        Proyecto activo
      </label>
      <span aria-hidden="true" className="truncate">
        {current?.name}
      </span>
      <Icon name="chevron-down" size={13} className="shrink-0 text-muted" />
      <select
        id={id}
        value={selected}
        onChange={(event) => setSelected(event.target.value)}
        className="absolute inset-0 cursor-pointer appearance-none opacity-0"
      >
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
    </div>
  );
}
