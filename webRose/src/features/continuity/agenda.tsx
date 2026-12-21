'use client';
import {
  agreementStatus,
  agreement,
  agreementKey,
  assignees,
  postponeDay,
} from '@rose/plan-review/agenda';
import { stage } from '@/shared/continuity/coordination';
import { useState } from 'react';
import { zoneName, zoneDay, zones } from '@/shared/continuity/zones';
import Link from 'next/link';
import { Button } from '@/shared/ui/button';
import { displayDate } from '@/shared/continuity/display';
import type { SharedProject, Turn } from '@/shared/continuity/project';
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
  const fields = [
    'body',
    'date',
    'time',
    'taskId',
    'interval',
    'done',
    'suspended',
    'timeZone',
  ] as const;
  return fields.some((field) => current[field] !== initial[field]);
}
export function ReminderReply({
  project,
  turn,
  update,
  restricted,
}: {
  project: SharedProject;
  turn: Turn;
  update: (p: SharedProject) => void;
  restricted?: boolean;
}) {
  const item = project.reminders?.find((r) => r.created === turn.created);
  if (item)
    return (
      <article className="studio-result space-y-2">
        <strong>
          {item.done ? 'Completado' : item.suspended ? 'En pausa' : 'En agenda'} · {item.body}
        </strong>
        <p>
          {displayDate(item.date)} {item.time} · {zoneName(item.timeZone)}
        </p>
        <Link className="underline" href="/alertas">
          Abrir agenda
        </Link>
      </article>
    );
  if (restricted) return <p>El perfil de gestión puede programar avisos.</p>;
  function set(status: Turn['status'], value?: Reminder) {
    const turns = project.turns?.map((t) =>
      t !== turn
        ? t
        : {
            ...t,
            status,
            ...(value && {
              body: value.body,
              taskId: value.taskId,
              scope: 'task' as const,
              alarm: {
                date: value.date,
                time: value.time,
                timeZone: value.timeZone,
                interval: value.interval,
              },
            }),
          },
    );
    update({
      ...project,
      turns,
      reminders: value
        ? [...(project.reminders ?? []), { ...value, created: turn.created }]
        : project.reminders,
    });
  }
  if (turn.status === 'paused') return <Button onClick={() => set('review')}>Retomar aviso</Button>;
  if (turn.status !== 'review' || !turn.alarm) return <p>Aviso retirado</p>;
  return (
    <article className="studio-result space-y-2">
      <strong>Revisar recordatorio</strong>
      <Editor
        key={JSON.stringify(turn)}
        project={project}
        cancel={() => set('canceled')}
        save={(r) => set('confirmed', r)}
        initial={{ ...turn.alarm, created: '', body: turn.body, taskId: turn.taskId, done: false }}
      />
    </article>
  );
}
function isOutdated(project: SharedProject, initial: Reminder) {
  const current = project.reminders?.find((r) => r.created === initial.created);
  return !!initial.created && (!current || changed(current, initial));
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
  const invalidTime = !!value.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.time);
  const stale = isOutdated(project, initial);
  return (
    <form
      className="@container grid min-w-0 gap-3 rounded-panel border border-line bg-raised p-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (!stale && !invalidTime && value.body.trim())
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
      <div className="grid gap-3 @sm:grid-cols-2">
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
          Hora
          <input
            className={control}
            type="time"
            value={invalidTime ? '' : (value.time ?? '')}
            onChange={(e) => set({ ...value, time: e.target.value })}
          />
        </label>
        <label>
          Zona horaria
          <select
            className={control}
            value={value.timeZone ?? ''}
            onChange={(e) => set({ ...value, timeZone: e.target.value || undefined })}
          >
            {['', ...zones].map((z) => (
              <option key={z} value={z}>
                {zoneName(z)}
              </option>
            ))}
          </select>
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
      {invalidTime && <p role="alert">Revisa la hora indicada. Elige una hora válida.</p>}
      {stale && (
        <p role="alert">
          Este aviso cambió. Cancela y vuelve a abrirlo para revisar la última versión.
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={cancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={stale || invalidTime || !value.body.trim()}>
          Guardar aviso
        </Button>
      </div>
    </form>
  );
}
function Delegate({ access, item }: { access: Access; item: Reminder }) {
  const { project, update, member } = access;
  const [owner, pick] = useState('');
  const key = agreementKey(item);
  const linked = project.threads?.find((t) => t.id === key);
  const people = assignees(project.members);
  if (linked)
    return (
      <Link className="col-start-2 py-2 text-sm underline" href={'/resumen?vista=control#' + key}>
        Acuerdo · {linked.owner} · {agreementStatus(stage(linked))} ·{' '}
        {displayDate(linked.due ?? item.date)} →
      </Link>
    );
  if (member || item.done || item.suspended || !people.length) return null;

  return (
    <details className="col-start-2 text-sm">
      <summary className="cursor-pointer py-2">Delegar</summary>
      <div className="grid gap-2 py-2">
        <label>
          Responsable del acuerdo
          <select className={control} value={owner} onChange={(e) => pick(e.target.value)}>
            <option value="">Elige a alguien</option>
            {people.map((m) => (
              <option key={m.name}>{m.name}</option>
            ))}
          </select>
        </label>
        <p>
          El acuerdo vence el {displayDate(item.date)}. Cambiar el aviso después no modifica el
          acuerdo.
        </p>
        <Button
          disabled={!owner || !item.taskId}
          onClick={() => {
            const proposal = agreement(item, item.taskId, owner, people);
            if (proposal) update({ ...project, threads: [proposal, ...(project.threads ?? [])] });
          }}
        >
          Crear acuerdo
        </Button>
      </div>
    </details>
  );
}
function Later({ item, replace }: { item: Reminder; replace: (r: Reminder) => void }) {
  const date = postponeDay(
    item.date,
    zoneDay(item.timeZone, new Date().toLocaleDateString('sv-SE')),
    item.interval,
  );
  if (item.suspended || date === item.date) return null;
  return (
    <Button size="sm" variant="secondary" onClick={() => replace({ ...item, date })}>
      {item.interval ? 'Saltar al' : 'Posponer al'} {displayDate(date)}
    </Button>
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
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 gap-y-1 border-b border-line py-3">
      <label className="work-select">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          aria-label={item.body}
          disabled={!!access.member || item.suspended}
          checked={item.done}
          onChange={() => replace(toggle(item))}
        />
      </label>
      <div className="grid min-w-0 flex-1 gap-1">
        <strong className="text-sm wrap-anywhere">{item.body}</strong>
        <Link className="work-reference truncate" href={'/programa#' + item.taskId}>
          {task?.title}
        </Link>
      </div>
      <div className="col-start-2 flex flex-wrap items-center gap-x-2 text-sm">
        <time>
          {displayDate(item.date)} {item.time} {item.timeZone && ' · ' + zoneName(item.timeZone)}
        </time>
        <span className="text-xs text-muted">
          {item.interval === 7 ? 'Semanal' : item.interval === 1 ? 'Diario' : 'Una vez'}
        </span>
      </div>
      <Delegate item={item} access={access} />
      {!access.member && !item.done && (
        <div className="col-start-2 mt-1 flex flex-wrap gap-2">
          <Later item={item} replace={replace} />
          <Button variant="secondary" size="sm" onClick={edit}>
            Editar
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => replace({ ...item, suspended: !item.suspended })}
          >
            {item.suspended ? 'Reactivar' : 'Pausar'}
          </Button>
        </div>
      )}
    </div>
  );
}

const windows = ['Hoy', '7 días', '30 días', 'Todo'] as const;
type WindowSize = (typeof windows)[number];
function readWindow(key: string): WindowSize {
  try {
    return windows.find((value) => value === localStorage.getItem(key)) ?? 'Todo';
  } catch {
    return 'Todo';
  }
}
function withinWindow(r: Reminder, day: string, value: WindowSize) {
  const offset = { Hoy: 0, '7 días': 6, '30 días': 29, Todo: Infinity }[value];
  return (Date.parse(r.date) - Date.parse(zoneDay(r.timeZone, day))) / 86400000 <= offset;
}
function Horizon({
  value,
  choose,
  hidden,
  temporary,
}: {
  value: WindowSize;
  choose: (next: WindowSize) => void;
  hidden: number;
  temporary: boolean;
}) {
  return (
    <div className="grid gap-2">
      <div
        role="group"
        aria-label="Periodo de agenda"
        className="flex flex-wrap gap-1 rounded-control bg-raised p-1"
      >
        {windows.map((w) => (
          <Button
            key={w}
            size="sm"
            variant={w === value ? 'primary' : 'ghost'}
            className="grow"
            aria-pressed={w === value}
            onClick={() => choose(w)}
          >
            {w}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted" role="status">
        {temporary ? 'Solo en esta sesión.' : 'Preferencia de este perfil en este navegador.'}{' '}
        {hidden > 0 && (
          <button className="underline" onClick={() => choose('Todo')}>
            Ver avisos posteriores · {hidden}
          </button>
        )}
      </p>
    </div>
  );
}
export function Agenda(access: Access) {
  const key = JSON.stringify([
    'duspine.agenda',
    access.project.id,
    access.member?.id ?? access.member?.name ?? null,
  ]);
  return <Schedule key={key} access={access} storage={key} />;
}
function Schedule({ access, storage }: { access: Access; storage: string }) {
  const [range, setRange] = useState(() => readWindow(storage));
  const [temporary, warn] = useState(false);
  function choose(value: WindowSize) {
    setRange(value);
    try {
      localStorage.setItem(storage, value);
      warn(false);
    } catch {
      warn(true);
    }
  }

  const { project, update, member } = access;
  const [editing, edit] = useState<Reminder>();

  const [notice, notify] = useState('');
  const day = new Date().toLocaleDateString('sv-SE');
  const { list, sorted, done, future, upcoming, groups } = agendaGroups(project, day, range);
  function replace(r: Reminder) {
    if (member) return;
    const existing = list.some((i) => i.created === r.created);
    update({
      ...project,
      reminders: existing ? list.map((i) => (i.created === r.created ? r : i)) : [...list, r],
    });
    notify(
      r.suspended
        ? 'En pausa · ' + r.body
        : r.done
          ? 'Completado · ' + r.body
          : [r.body, displayDate(r.date), r.time, r.timeZone && zoneName(r.timeZone)]
              .filter(Boolean)
              .join(' · '),
    );
  }
  const card = (r: Reminder) => (
    <Card key={r.created} item={r} access={access} edit={() => edit(r)} replace={replace} />
  );
  return (
    <section aria-label="Agenda de obra" className="grid min-w-0 grid-cols-1 gap-4">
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
      {future.length > 0 && (
        <Horizon
          value={range}
          choose={choose}
          hidden={future.length - upcoming.length}
          temporary={temporary}
        />
      )}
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
      {!list.some((r) => !r.done) && !editing && (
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

function agendaGroups(project: SharedProject, day: string, range: WindowSize) {
  const { reminders: list = [] } = project;
  const sorted = list
    .filter((r) => !r.done && !r.suspended)
    .sort((a, b) => (a.date + (a.time || '24:00')).localeCompare(b.date + (b.time || '24:00')));
  const done = list.filter((r) => r.done);
  const future = sorted.filter((r) => r.date > zoneDay(r.timeZone, day));
  const upcoming = future.filter((r) => withinWindow(r, day, range));
  const groups = [
    ['Atrasados', sorted.filter((r) => r.date < zoneDay(r.timeZone, day))],
    ['Hoy', sorted.filter((r) => r.date === zoneDay(r.timeZone, day))],
    ['Próximos', upcoming],
    ['En pausa', list.filter((r) => r.suspended && !r.done)],
  ] as const;
  return { list, sorted, done, future, upcoming, groups };
}
