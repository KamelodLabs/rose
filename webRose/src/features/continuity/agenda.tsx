'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/shared/ui/button';
import { displayDate } from '@/shared/continuity/display';
import type { SharedProject } from '@/shared/continuity/project';
import type { Access } from './coordination';

type Reminder = NonNullable<SharedProject['reminders']>[number];
const control =
  'block w-full min-w-0 rounded-control border border-line bg-canvas px-3 py-2 text-sm';
function advanceDay(date: string, days: number) {
  const next = new Date(date + 'T12:00:00Z');
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}
function toggle(r: Reminder) {
  if (!r.interval || r.done) return { ...r, done: !r.done };
  return { ...r, date: advanceDay(r.date, r.interval) };
}
function changed(current: Reminder, initial: Reminder) {
  const fields = ['body', 'date', 'time', 'taskId', 'interval', 'done'] as const;
  return fields.some((field) => current[field] !== initial[field]);
}
function Editor({
  project,
  initial,
  save,
  cancel,
}: {
  project: SharedProject;
  initial: Reminder;
  save: (r: Reminder) => void;
  cancel: () => void;
}) {
  const [value, set] = useState(initial);
  const current = project.reminders?.find((r) => r.created === initial.created);
  const stale = !!initial.created && (!current || changed(current, initial));
  return (
    <form
      className="grid gap-3 rounded-panel border border-line bg-raised p-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (!stale && value.body.trim())
          save({
            ...value,
            body: value.body.trim(),
            created: value.created || new Date().toISOString(),
          });
      }}
    >
      <label>
        Recordatorio
        <input
          autoFocus
          required
          maxLength={8000}
          className={control}
          value={value.body}
          onChange={(e) => set({ ...value, body: e.target.value })}
          placeholder="Revisar losa"
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="min-w-0">
          Actividad
          <select
            className={control}
            value={value.taskId}
            onChange={(e) => set({ ...value, taskId: e.target.value })}
          >
            {project.tasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fecha del aviso
          <input
            required
            className={control}
            type="date"
            value={value.date}
            onChange={(e) => set({ ...value, date: e.target.value })}
          />
        </label>
        <label>
          Hora local
          <input
            className={control}
            type="time"
            value={value.time ?? ''}
            onChange={(e) => set({ ...value, time: e.target.value })}
          />
        </label>
        <label>
          Repetir
          <select
            className={control}
            value={value.interval}
            onChange={(e) => set({ ...value, interval: Number(e.target.value) })}
          >
            <option value={0}>Una vez</option>
            <option value={1}>Diario</option>
            <option value={7}>Semanal</option>
          </select>
        </label>
      </div>
      {stale && (
        <p role="alert">
          Este aviso cambió. Cancela y vuelve a abrirlo para revisar la última versión.
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={stale || !value.body.trim()}>
          Guardar aviso
        </Button>
      </div>
    </form>
  );
}
function Card({
  item,
  access,
  edit,
  replace,
}: {
  item: Reminder;
  access: Access;
  edit: () => void;
  replace: (r: Reminder) => void;
}) {
  const task = access.project.tasks.find((t) => t.id === item.taskId);
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-line py-3">
      <label className="work-select">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          aria-label={item.body}
          disabled={!!access.member}
          checked={item.done}
          onChange={() => replace(toggle(item))}
        />
      </label>
      <div className="grid min-w-0 flex-1 gap-1">
        <strong className="break-words text-sm">{item.body}</strong>
        <Link className="work-reference truncate" href={'/programa#' + item.taskId}>
          {task?.title}
        </Link>
      </div>
      <div className="grid gap-1 text-sm">
        <time>
          {displayDate(item.date)} {item.time}
        </time>
        <span className="text-xs text-muted">
          {item.interval === 7 ? 'Semanal' : item.interval === 1 ? 'Diario' : 'Una vez'}
        </span>
      </div>
      {!access.member && !item.done && (
        <Button variant="secondary" size="sm" onClick={edit}>
          Editar
        </Button>
      )}
    </div>
  );
}
export function Agenda(access: Access) {
  const { project, update, member } = access;
  const [editing, edit] = useState<Reminder>();

  const [notice, notify] = useState('');
  const day = new Date().toLocaleDateString('sv-SE');
  const list = project.reminders ?? [];
  const sorted = list
    .filter((r) => !r.done)
    .sort((a, b) => (a.date + (a.time || '24:00')).localeCompare(b.date + (b.time || '24:00')));
  const done = list.filter((r) => r.done);
  const groups = [
    ['Atrasados', sorted.filter((r) => r.date < day)],
    ['Hoy', sorted.filter((r) => r.date === day)],
    ['Próximos', sorted.filter((r) => r.date > day)],
  ] as const;
  function replace(r: Reminder) {
    if (member) return;
    const existing = list.some((i) => i.created === r.created);
    update({
      ...project,
      reminders: existing ? list.map((i) => (i.created === r.created ? r : i)) : [...list, r],
    });
    notify(
      r.done
        ? 'Completado · ' + r.body
        : r.body + ' · ' + displayDate(r.date) + ' ' + (r.time ?? ''),
    );
  }
  const card = (r: Reminder) => (
    <Card key={r.created} item={r} access={access} edit={() => edit(r)} replace={replace} />
  );
  return (
    <section aria-label="Agenda de obra" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Agenda · {sorted.length}</h2>
        {!member && !editing && (
          <Button
            size="sm"
            disabled={!project.tasks.length}
            onClick={() =>
              edit({
                taskId: project.tasks[0]!.id,
                created: '',
                date: day,
                time: '',
                body: '',
                interval: 0,
                done: false,
              })
            }
          >
            Nuevo recordatorio
          </Button>
        )}
      </div>
      {!member && editing && (
        <Editor
          key={editing.created}
          project={project}
          initial={editing}
          cancel={() => edit(undefined)}
          save={(r) => {
            replace(r);
            edit(undefined);
          }}
        />
      )}
      {notice && (
        <p role="status" className="sr-only">
          {notice}
        </p>
      )}
      {!sorted.length && !editing && (
        <p className="text-sm text-muted">Sin recordatorios pendientes.</p>
      )}
      {groups.map(
        ([title, items]) =>
          items.length > 0 && (
            <section key={title}>
              <h3 className="text-sm font-semibold text-muted">
                {title} · {items.length}
              </h3>
              {items.map(card)}
            </section>
          ),
      )}
      {done.length > 0 && (
        <details>
          <summary className="cursor-pointer py-2 text-sm font-medium">
            Completados · {done.length}
          </summary>
          {done.map(card)}
        </details>
      )}
    </section>
  );
}
