'use client';

import { useState } from 'react';
import {
  evidenceLabel,
  fieldTasks,
  taskStatusLabel,
  type EvidenceKind,
  type FieldTask,
  type TaskStatus,
} from '@/shared/fixtures/demo-data';
import { cn } from '@/shared/lib/cn';
import { Badge, type BadgeTone } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { Icon, type IconName } from '@/shared/ui/icon';

type FilterValue = EvidenceKind | 'all';

const filters: Array<{ value: FilterValue; label: string }> = [
  { value: 'all', label: 'Todas' },
  { value: 'photo', label: 'Con foto' },
  { value: 'audio', label: 'Con audio' },
  { value: 'geo', label: 'Con geo' },
];

const columns: Array<{ status: TaskStatus; hint: string }> = [
  { status: 'pending', hint: 'Asignadas para hoy' },
  { status: 'progress', hint: 'Trabajo activo en campo' },
  { status: 'blocked', hint: 'Requieren decisión' },
  { status: 'validated', hint: 'Cerradas por supervisión' },
];

const statusTone: Record<TaskStatus, BadgeTone> = {
  pending: 'neutral',
  progress: 'primary',
  blocked: 'danger',
  validated: 'success',
};

const evidenceIcon: Record<EvidenceKind, IconName> = {
  photo: 'image',
  audio: 'file-text',
  geo: 'shield-check',
};

function TaskCard({ task }: { task: FieldTask }) {
  return (
    <Card as="article" aria-labelledby={`${task.id}-title`} className="p-3.5">
      <div className="flex items-start justify-between gap-2">
        <h3 id={`${task.id}-title`} className="text-[13px] font-semibold leading-snug text-ink">
          {task.title}
        </h3>
        <Badge tone={statusTone[task.status]}>{taskStatusLabel[task.status]}</Badge>
      </div>
      <p className="mt-1.5 text-[12px] leading-relaxed text-muted">{task.detail}</p>
      <p className="mt-2 text-[11px] text-muted">
        {task.area} · {task.assignee}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {task.evidence.map((kind) => (
          <span
            key={kind}
            className="inline-flex items-center gap-1 rounded-full border border-line bg-raised px-2 py-1 text-[10px] font-medium text-muted"
          >
            <Icon name={evidenceIcon[kind]} size={11} />
            {evidenceLabel[kind]}
          </span>
        ))}
        <span className="numeric ml-auto text-[10px] text-muted">Vence {task.due}</span>
      </div>
      <a
        href="#reporte"
        className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-on-context hover:underline"
      >
        Reportar
        <Icon name="arrow-right" size={12} />
      </a>
    </Card>
  );
}

function FilterChips({
  active,
  onChange,
}: {
  active: FilterValue;
  onChange: (value: FilterValue) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Filtrar tareas por evidencia"
      className="flex flex-wrap items-center gap-1.5"
    >
      {filters.map((filter) => {
        const selected = active === filter.value;
        return (
          <button
            key={filter.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(filter.value)}
            className={cn(
              'h-8 rounded-full border px-3 text-[11px] font-medium transition-colors duration-200',
              selected
                ? 'border-focus bg-context text-on-context'
                : 'border-control-line bg-surface text-muted hover:bg-raised hover:text-ink',
            )}
          >
            {filter.label}
          </button>
        );
      })}
    </div>
  );
}

function BoardColumn({ status, tasks }: { status: TaskStatus; tasks: FieldTask[] }) {
  const column = columns.find((item) => item.status === status);
  return (
    <section aria-labelledby={`column-${status}`} className="min-w-0">
      <div className="mb-3 flex items-end justify-between gap-2 px-1">
        <div>
          <h2 id={`column-${status}`} className="text-sm font-semibold text-ink">
            {taskStatusLabel[status]}
          </h2>
          <p className="mt-0.5 text-[11px] text-muted">{column?.hint}</p>
        </div>
        <span className="numeric font-mono text-[11px] text-muted">{tasks.length}</span>
      </div>
      <div className="flex min-h-24 flex-col gap-2 rounded-container border border-line/80 bg-raised/50 p-2">
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} />
        ))}
        {tasks.length === 0 ? (
          <p className="px-2 py-6 text-center text-[11px] text-muted">
            Sin tareas con este filtro.
          </p>
        ) : null}
      </div>
    </section>
  );
}

export function FieldBoard() {
  const [filter, setFilter] = useState<FilterValue>('all');
  const filtered =
    filter === 'all' ? fieldTasks : fieldTasks.filter((task) => task.evidence.includes(filter));

  return (
    <section aria-labelledby="tablero-campo-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="tablero-campo-title" className="text-base font-semibold text-ink">
            Tablero de campo
          </h2>
          <p className="mt-1 text-xs text-muted">
            {filtered.length} tareas visibles · validación de supervisión
          </p>
        </div>
        <FilterChips active={filter} onChange={setFilter} />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-4">
        {columns.map((column) => (
          <BoardColumn
            key={column.status}
            status={column.status}
            tasks={filtered.filter((task) => task.status === column.status)}
          />
        ))}
      </div>
    </section>
  );
}
