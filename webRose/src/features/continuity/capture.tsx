'use client';
import { fields, keys, type Shift } from '@/shared/continuity/shift';
import { useFieldDraft, type DraftCache } from './field-draft';
import { VoiceNote } from './voice-note';
import { Fragment, useState, type FormEvent } from 'react';
import { Button } from '@/shared/ui/button';
import type { Activity, FieldReport, FileRef } from '@/shared/continuity/project';
import { Preview, Upload } from './files';
import { resolveBlock } from './plan';
import { holds } from '@/shared/continuity/workday';
import type { ProgramProps } from './program';
import type { Member } from '@/shared/continuity/coordination';

const input = 'rounded-control border border-line bg-canvas px-3 py-2 text-sm';
const modes = ['Avance', 'Incidencia', 'Evidencia'] as const;
type Mode = (typeof modes)[number];
type Selection = ProgramProps & { task: Activity; member?: Member };
function Resolution({ project, update, task }: Selection) {
  const [reason, set] = useState('');
  if (project.reports.some((r) => r.taskId === task.id && holds(r)))
    return <p>Revisa y cierra la incidencia en Control para liberar la actividad.</p>;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-control bg-raised p-3">
      <strong className="text-sm">Actividad bloqueada</strong>
      <input
        className={input + ' grow'}
        value={reason}
        onChange={(e) => set(e.target.value)}
        placeholder="¿Cómo se resolvió?"
        aria-label="Solución"
      />
      <Button
        size="sm"
        disabled={!reason.trim()}
        onClick={() => update(resolveBlock(project, task, reason))}
      >
        Resolver bloqueo
      </Button>
    </div>
  );
}
function Measured({ values }: { values: Record<string, string> }) {
  return (
    <div className="flex flex-wrap gap-2">
      <input
        required
        type="number"
        name="quantity"
        defaultValue={values.quantity}
        aria-label="Cantidad"
        min="0.001"
        step="0.001"
        placeholder="Cantidad"
        className={input + ' w-32'}
      />
      <select name="unit" defaultValue={values.unit} aria-label="Unidad" className={input}>
        {['m²', 'm³', 'm', 'kg', 't', 'pza', 'h', 'jornada', '%'].map((u) => (
          <option key={u}>{u}</option>
        ))}
      </select>
    </div>
  );
}
function record(task: Activity, mode: Mode, data: FormData, files: FileRef[]): FieldReport {
  const progress = mode === 'Avance';
  return {
    id: crypto.randomUUID(),
    shiftLog: details(data),
    date: new Date().toISOString(),
    taskId: task.id,
    title: task.title,
    mode,
    blocked: task.blocked || data.has('blocked'),
    issue: mode === 'Incidencia' ? { blocks: data.has('blocked'), events: [] } : undefined,
    quantity: progress ? String(data.get('quantity')) : '1',
    unit: progress ? String(data.get('unit')) : mode.toLowerCase(),
    note: String(data.get('note')).trim() || files.map((f) => f.name).join(', '),
    files,
  };
}
function Entry({
  project,
  update,
  task,
  mode,
  member,
  cache,
  draftId,
}: Selection & { mode: Mode; cache: DraftCache; draftId: string }) {
  const { draft, loading, status, save } = useFieldDraft(draftId, cache);
  const { note, files, values } = draft;
  const [epoch, reset] = useState(0);
  function clear() {
    save(null);
    reset((n) => n + 1);
  }
  function change(value: string) {
    save({ note: value });
    tell('');
  }
  function attach(file: FileRef) {
    save({ files: [...files, file] });
    tell('');
  }
  const [reading, busy] = useState(false);
  const [message, tell] = useState('');
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (note.length > 1200) return;
    const r = record(task, mode, new FormData(e.currentTarget), files);
    r.authorName = member?.name ?? 'Supervisión web';
    r.authorId = member ? (member.id ?? 'legacy:' + member.name) : 'personal-web';
    if (!r.note) {
      tell('Describe lo ocurrido en campo.');
      return;
    }
    update({
      ...project,
      reports: [r, ...project.reports],
      tasks: project.tasks.map((t) => (t.id === task.id ? { ...t, blocked: r.blocked } : t)),
    });
    e.currentTarget.reset();
    e.currentTarget.querySelector('details')?.removeAttribute('open');
    clear();
    tell('Registro añadido a la bitácora de ' + task.title + '.');
  }
  if (loading) return <p role="status">Abriendo registro…</p>;
  return (
    <form
      onChange={(e) => {
        const field = e.target;
        if (
          !(field instanceof HTMLInputElement || field instanceof HTMLSelectElement) ||
          !field.name
        )
          return;
        save({
          values: {
            ...values,
            [field.name]:
              field instanceof HTMLInputElement && field.type === 'checkbox'
                ? field.checked
                  ? 'yes'
                  : ''
                : field.value,
          },
        });
        tell('');
      }}
      onSubmit={submit}
      className="grid gap-3"
    >
      <Fragment key={epoch}>
        {mode === 'Avance' && <Measured values={values} />}
        {mode === 'Incidencia' && (
          <label className="flex gap-2 text-sm">
            <input type="checkbox" name="blocked" defaultChecked={!!values.blocked} />
            Impide continuar la actividad
          </label>
        )}
        <textarea
          required={mode !== 'Evidencia'}
          name="note"
          value={note}
          onChange={(e) => change(e.target.value)}
          maxLength={1200}
          aria-label="Nota de campo"
          className={input + ' min-h-20'}
          placeholder={mode === 'Incidencia' ? 'Describe la incidencia' : '¿Qué cambió en obra?'}
        />
        <ShiftFields values={values} />
        <VoiceNote key={message} note={note} change={change} />
        {note.length > 1200 && (
          <p role="alert">Acorta la nota en {note.length - 1200} caracteres.</p>
        )}
        <div className="flex flex-wrap gap-3">
          {files.map((f, i) => (
            <div key={i}>
              <Preview file={f} />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => save({ files: files.filter((a) => a !== f) })}
              >
                Quitar
              </Button>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <fieldset disabled={reading} className="flex flex-wrap gap-2">
            <div className="sm:hidden">
              <Upload camera loading={busy} label="Fotografía" select={attach} />
            </div>
            <Upload loading={busy} label="Adjuntar foto o PDF" select={attach} />
          </fieldset>
          <Button type="submit" disabled={reading || (mode === 'Evidencia' && !files.length)}>
            Guardar {mode.toLowerCase()}
          </Button>
        </div>
        {status && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span role="status">{status}</span>
            <Button
              size="sm"
              variant="ghost"
              disabled={reading}
              onClick={() => {
                if (confirm('¿Descartar este borrador y sus adjuntos?')) {
                  clear();
                  tell('');
                }
              }}
            >
              Descartar
            </Button>
          </div>
        )}
        {message && (
          <p role="status" className="text-sm">
            {message}
          </p>
        )}
      </Fragment>
    </form>
  );
}
export function Capture({ taskId, ...props }: ProgramProps & { taskId?: string; member?: Member }) {
  const [id, select] = useState(taskId);
  const [mode, pick] = useState<Mode>('Avance');
  const task = props.project.tasks.find((t) => t.id === id) ?? props.project.tasks[0]!;
  const [cache] = useState<DraftCache>(() => new Map());
  const draftId = JSON.stringify([
    props.project.id,
    props.member?.id ?? props.member?.name ?? null,
    task.id,
    mode,
  ]);
  return (
    <section className="space-y-4 rounded-xl border border-line p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          className={input + ' font-medium'}
          value={task.id}
          aria-label="Actividad"
          onChange={(e) => {
            select(e.target.value);
          }}
        >
          {props.project.tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap gap-1 rounded-control bg-raised p-1">
          {modes.map((m) => (
            <Button
              key={m}
              size="sm"
              variant={m === mode ? 'secondary' : 'ghost'}
              aria-pressed={m === mode}
              onClick={() => pick(m)}
            >
              {m}
            </Button>
          ))}
        </div>
      </div>
      {task.blocked && !props.member && <Resolution {...props} task={task} key={task.id} />}
      <Entry key={draftId} draftId={draftId} cache={cache} {...props} task={task} mode={mode} />
    </section>
  );
}

function details(data: FormData) {
  const values: Shift = {};
  for (const key of keys) {
    const value = String(data.get('day-' + key) ?? '').trim();
    if (value) values[key] = value;
  }
  return Object.keys(values).length ? values : undefined;
}
function ShiftFields({ values }: { values: Record<string, string> }) {
  return (
    <details className="rounded-control border border-line text-sm">
      <summary className="cursor-pointer p-3 font-medium">Datos de jornada</summary>
      <div className="grid gap-3 p-3 pt-0 sm:grid-cols-2">
        {keys.map((key) => (
          <label key={key} className="grid min-w-0 gap-1">
            {fields[key]}
            {key === 'shift' ? (
              <select className={input} name="day-shift" defaultValue={values['day-shift']}>
                <option value="">Sin especificar</option>
                <option>Mañana</option>
                <option>Tarde</option>
                <option>Noche</option>
              </select>
            ) : (
              <input
                className={input + ' min-w-0'}
                name={'day-' + key}
                defaultValue={values['day-' + key]}
                maxLength={180}
              />
            )}
          </label>
        ))}
      </div>
    </details>
  );
}
