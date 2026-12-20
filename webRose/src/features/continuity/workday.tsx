'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { Activity, FileRef, FieldReport, SharedProject } from '@/shared/continuity/project';
import { Button } from '@/shared/ui/button';

type Props = { project: SharedProject; update: (project: SharedProject) => void };
const input = 'rounded-control border border-line bg-canvas px-3 py-2 text-sm focus:border-primary';
const row = 'flex flex-wrap items-center gap-3 border-b border-line py-4';
const muted = 'text-sm text-muted';
function ActivityRow({
  task,
  change,
}: {
  task: Activity;
  change: (patch: Partial<Activity>) => void;
}) {
  return (
    <div className={row}>
      <strong className="min-w-36 flex-1">{task.title}</strong>
      <input
        aria-label={'Responsable de ' + task.title}
        key={task.owner}
        className={input + ' w-36'}
        defaultValue={task.owner}
        placeholder="Sin responsable"
        onBlur={(e) => {
          if (e.target.value.trim() !== (task.owner ?? ''))
            change({ owner: e.target.value.trim() });
        }}
      />
      <input
        aria-label={'Fecha de ' + task.title}
        className={input}
        type="date"
        value={task.due}
        onChange={(e) => change({ due: e.target.value })}
      />
      <Button
        size="sm"
        variant="secondary"
        aria-pressed={task.blocked}
        onClick={() => change({ blocked: !task.blocked })}
      >
        {task.blocked ? 'Desbloquear' : 'Bloquear'}
      </Button>
      <Link
        className="rounded-control bg-primary px-3 py-2 text-sm text-on-primary hover:bg-primary-hover"
        href={'/campo?tarea=' + task.id}
      >
        Registrar
      </Link>
    </div>
  );
}
function Activities({ project, update }: Props) {
  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = String(new FormData(e.currentTarget).get('title')).trim();
    if (!title || project.tasks.some((t) => t.title.toLowerCase() === title.toLowerCase())) return;
    update({
      ...project,
      tasks: [...project.tasks, { id: crypto.randomUUID(), title, due: '', blocked: false }],
    });
    e.currentTarget.reset();
  }
  return (
    <>
      <form onSubmit={create} className="flex gap-2">
        <input
          required
          maxLength={100}
          name="title"
          className={input + ' min-w-0 flex-1'}
          placeholder="Nueva actividad"
          aria-label="Nueva actividad"
        />
        <Button type="submit">Agregar</Button>
      </form>
      {project.tasks.map((task) => (
        <ActivityRow
          key={task.id}
          task={task}
          change={(patch) =>
            update({
              ...project,
              tasks: project.tasks.map((t) => (t === task ? { ...t, ...patch } : t)),
            })
          }
        />
      ))}
    </>
  );
}
function FileLink({ file }: { file: FileRef }) {
  const ext = file.name.split('.').pop()?.toLowerCase();
  const types: Record<string, string> = {
    jpeg: 'image/jpeg',
    jpg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    heic: 'image/heic',
    pdf: 'application/pdf',
  };
  const type = types[ext ?? ''] ?? 'application/octet-stream';
  const url = 'data:' + type + ';base64,' + file.data;
  return (
    <a href={url} download={file.name} className="block max-w-52 break-all text-sm underline">
      {file.image && (
        <Image
          unoptimized
          width={208}
          height={144}
          src={url}
          alt={file.name}
          className="mb-2 h-36 w-full rounded-control object-cover"
        />
      )}
      {file.name}
    </a>
  );
}
function Review({ report, change }: { report: FieldReport; change: (r: FieldReport) => void }) {
  const [note, setNote] = useState('');
  function decide(status: 'Observado' | 'Aprobado') {
    const review = {
      reviewer: 'Supervisión web',
      date: new Date().toISOString(),
      status,
      note: note.trim() || 'Avance verificado',
    };
    change({ ...report, reviews: [review, ...(report.reviews ?? [])] });
    setNote('');
  }
  return (
    <>
      {report.reviews?.map((r) => (
        <p key={r.date} className={muted}>
          {r.status} · {r.reviewer} · {r.note}
        </p>
      ))}
      {report.reviews?.[0]?.status !== 'Aprobado' && (
        <div className="flex flex-wrap gap-2">
          <input
            className={input}
            placeholder="Comentario de revisión"
            aria-label={'Revisión de ' + report.title}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button variant="secondary" disabled={!note.trim()} onClick={() => decide('Observado')}>
            Observar
          </Button>
          <Button onClick={() => decide('Aprobado')}>Aprobar</Button>
        </div>
      )}
    </>
  );
}
function Records({ project, update }: Props) {
  if (!project.reports.length)
    return (
      <p>
        No hay reportes.{' '}
        <Link className="underline" href="/campo">
          Registrar avance
        </Link>
      </p>
    );
  return project.reports.map((r) => (
    <article id={r.id} key={r.id} className="space-y-3 border-b border-line py-5">
      <div className="flex flex-wrap justify-between gap-2">
        <h2 className="font-semibold">
          {r.title} · {r.quantity} {r.unit}
        </h2>
        <time className={muted}>{new Date(r.date).toLocaleString('es-MX')}</time>
      </div>
      <p>{r.note}</p>
      <div className="flex flex-wrap gap-3">
        {r.files.map((f, i) => (
          <FileLink key={i} file={f} />
        ))}
      </div>
      <Review
        report={r}
        change={(next) =>
          update({ ...project, reports: project.reports.map((item) => (item === r ? next : item)) })
        }
      />
    </article>
  ));
}
function Capture({ project, update, taskId }: Props & { taskId?: string }) {
  const [file, setFile] = useState<FileRef>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  function attach(value?: File) {
    setFile(undefined);
    setError('');
    if (!value) return;
    if (value.size > 10 * 1024 * 1024 || !value.size) {
      setError('Elige un archivo no vacío de hasta 10 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      setFile({
        image: value.type.startsWith('image/'),
        name: value.name,
        data: String(reader.result).split(',')[1]!,
      });
    reader.onerror = () => setError('No se pudo abrir el archivo.');
    reader.onloadend = () => setPending(false);
    setPending(true);
    reader.readAsDataURL(value);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const task = project.tasks.find((t) => t.id === data.get('task'))!;
    const note = String(data.get('note')).trim();
    const unit = String(data.get('unit')).trim();
    if (!note || !unit) return;
    const report = {
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      taskId: task.id,
      title: task.title,
      blocked: task.blocked,
      quantity: String(data.get('quantity')),
      unit,
      note,
      files: file ? [file] : [],
    };
    update({ ...project, reports: [report, ...project.reports] });
    setFile(undefined);
    e.currentTarget.reset();
  }
  return (
    <form className={row} onSubmit={submit}>
      <select className={input} name="task" defaultValue={taskId} aria-label="Actividad">
        {project.tasks.map((t) => (
          <option key={t.id} value={t.id}>
            {t.title}
          </option>
        ))}
      </select>
      <input
        className={input + ' w-32'}
        required
        name="quantity"
        placeholder="Cantidad"
        aria-label="Cantidad"
        type="number"
        min="0.001"
        step="0.001"
      />
      <input
        className={input + ' w-24'}
        name="unit"
        required
        aria-label="Unidad"
        placeholder="Unidad"
      />
      <input
        className={input + ' grow'}
        name="note"
        required
        placeholder="¿Qué cambió en obra?"
        aria-label="Nota"
      />
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        aria-label="Adjuntar evidencia"
        disabled={pending}
        onChange={(e) => attach(e.target.files?.[0])}
        className="max-w-full text-sm"
      />
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={pending || !!error}>
        Registrar avance
      </Button>
    </form>
  );
}
function toggleReminder(r: NonNullable<SharedProject['reminders']>[number]) {
  if (!r.interval || r.done) return { ...r, done: !r.done };
  const next = new Date(r.date);
  next.setUTCDate(next.getUTCDate() + r.interval);
  return { ...r, date: next.toISOString().slice(0, 10) };
}
function Alerts({ project, update }: Props) {
  const reminders = project.reminders ?? [];
  return (
    <>
      {project.tasks
        .filter((t) => t.blocked)
        .map((t) => (
          <Link key={t.id} href="/programa" className={row}>
            {t.title} · Bloqueada
          </Link>
        ))}
      {reminders.map((r) => (
        <label key={r.created} className={row}>
          <input
            type="checkbox"
            checked={r.done}
            onChange={() =>
              update({
                ...project,
                reminders: reminders.map((item) => (item === r ? toggleReminder(r) : item)),
              })
            }
          />
          {r.body}
          <span className={muted}>
            {r.date} {r.time}
          </span>
        </label>
      ))}
      {!reminders.length && !project.tasks.some((t) => t.blocked) && <p>Sin alertas pendientes.</p>}
    </>
  );
}
const labels: Record<string, string> = {
  programa: 'Programa',
  campo: 'Campo',
  evidencia: 'Evidencia',
  alertas: 'Alertas',
  archivos: 'Archivos',
  control: 'Control',
  equipo: 'Equipo',
};
export function Workday({
  section,
  taskId,
  ...props
}: Props & { section: string; taskId?: string }) {
  const { project } = props;
  const activities = ['programa', 'equipo', 'resumen'].includes(section);
  const records = ['campo', 'evidencia', 'control', 'resumen'].includes(section);
  return (
    <section className="mx-auto max-w-5xl space-y-5 px-5 py-8 text-ink sm:px-10">
      <p className={muted}>
        {project.name} / {project.tasks.length} actividades · {project.reports.length} reportes
      </p>
      <h1 className="text-2xl font-semibold tracking-tight">
        {labels[section] ?? 'Resumen de obra'}
      </h1>
      {activities && <Activities {...props} />}
      {section === 'campo' && <Capture {...props} taskId={taskId} />}
      {section === 'alertas' && <Alerts {...props} />}
      {section === 'archivos' && (
        <div className={row}>
          {[...project.documents, ...project.reports.flatMap((r) => r.files)].map((f, i) => (
            <FileLink key={i} file={f} />
          ))}
        </div>
      )}
      {section === 'costos' && <p>No hay partidas de costos vinculadas a esta obra.</p>}
      {records && <Records {...props} />}
    </section>
  );
}
