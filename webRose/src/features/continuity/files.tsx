'use client';
import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import type { FileRef } from '@/shared/continuity/project';
import type { ProgramProps } from './program';
import { Button } from '@/shared/ui/button';

const types: Record<string, string> = {
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  pdf: 'application/pdf',
};
const mime = (name: string) => types[name.split('.').pop()?.toLowerCase() ?? ''];
export function Preview({ file }: { file: FileRef }) {
  const ref = useRef<HTMLDialogElement>(null);
  const url = 'data:' + (mime(file.name) ?? 'application/octet-stream') + ';base64,' + file.data;
  return (
    <>
      <button
        type="button"
        className="grid max-w-48 gap-1 text-left text-sm font-medium"
        onClick={() => ref.current?.showModal()}
      >
        {file.image && (
          <Image
            unoptimized
            width={192}
            height={128}
            src={url}
            alt={file.name}
            className="h-32 w-full rounded-lg object-cover"
          />
        )}
        <span className="truncate">{file.name}</span>
      </button>
      <dialog
        ref={ref}
        aria-label={'Vista previa: ' + file.name}
        className="m-auto max-h-[90dvh] max-w-[94vw] rounded-xl bg-canvas p-4 text-ink backdrop:bg-black/50"
      >
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <strong className="grow break-all">{file.name}</strong>
          <a href={url} download={file.name} className="text-sm underline">
            Descargar
          </a>
          <Button variant="secondary" size="sm" onClick={() => ref.current?.close()}>
            Cerrar
          </Button>
        </div>
        {file.image ? (
          <Image
            unoptimized
            width={1024}
            height={768}
            src={url}
            alt="Vista ampliada"
            className="max-h-[72dvh] w-auto object-contain"
          />
        ) : (
          <iframe title={file.name} src={url} className="h-[70dvh] w-[80vw]" sandbox="" />
        )}
      </dialog>
    </>
  );
}
export function Upload({
  select,
  label,
  loading,
}: {
  select: (file: FileRef) => void;
  label: string;
  loading?: (busy: boolean) => void;
}) {
  const [error, setError] = useState('');
  const [busy, set] = useState(false);
  const latest = useRef(select);
  useEffect(() => {
    latest.current = select;
    return () => {
      latest.current = () => {};
    };
  }, [select]);
  function read(file?: File) {
    if (!file) return;
    const type = mime(file.name);
    if (!type || !file.size || file.size > 10485760) {
      setError('Usa una imagen o un PDF de hasta 10 MB.');
      return;
    }
    set(true);
    loading?.(true);
    setError('');
    const reader = new FileReader();
    reader.onerror = () => setError('No se pudo leer el archivo.');
    reader.onload = () =>
      latest.current({
        name: file.name,
        image: type.startsWith('image/'),
        data: String(reader.result).split(',')[1]!,
        added: new Date().toISOString(),
      });
    reader.onloadend = () => {
      set(false);
      loading?.(false);
    };
    reader.readAsDataURL(file);
  }
  return (
    <div>
      <label className="inline-flex cursor-pointer items-center rounded-control border border-line px-3 py-2 text-sm font-medium hover:bg-raised focus-within:ring-2">
        {busy ? 'Leyendo…' : label}
        <input
          type="file"
          className="sr-only"
          disabled={busy}
          accept=".jpeg,.jpg,.png,.webp,.pdf"
          onChange={(e) => {
            read(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function labelFor(file: FileRef) {
  return [file.folder, file.name, file.version ? 'v' + file.version : '']
    .filter(Boolean)
    .join(' · ');
}
export function Library({ project, update, readOnly }: ProgramProps) {
  const [q, search] = useState('');
  const [id, select] = useState('');
  const [folder, set] = useState('');
  function add(file: FileRef) {
    const prior = project.documents.filter(
      (f) => f.name === file.name && f.taskId === (id || undefined) && f.folder === folder.trim(),
    );
    const version = 1 + Math.max(0, ...prior.map((f) => f.version ?? 1));
    const doc = { ...file, folder: folder.trim(), taskId: id || undefined, version };
    update({ ...project, documents: [doc, ...project.documents] });
  }
  const docs = project.documents.map((f) => ({ file: f, task: f.taskId, date: f.added ?? '' }));
  const reports = project.reports.flatMap((r) =>
    r.files.map((f) => ({ file: f, task: r.taskId, date: r.date })),
  );
  const files = [...docs, ...reports]
    .filter(
      ({ file, task }) =>
        (!id || id === task) && labelFor(file).toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 text-sm">
        <input
          aria-label="Buscar archivos"
          className="grow rounded-control border border-line px-3 py-2"
          placeholder="Buscar nombre, carpeta o versión"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select
          className="rounded-control border border-line px-2"
          aria-label="Actividad vinculada"
          value={id}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">Toda la obra</option>
          {project.tasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
        {!readOnly && (
          <>
            <input
              className="rounded-control border border-line px-3"
              value={folder}
              onChange={(e) => set(e.target.value)}
              aria-label="Carpeta de destino"
              placeholder="Carpeta de destino"
            />
            <Upload key={folder + id} label="Subir archivo" select={add} />
          </>
        )}
      </div>
      <p className="text-sm text-muted">
        Para añadir una versión, conserva el nombre, la carpeta y la actividad.
      </p>
      {!files.length && <p>No hay archivos en esta vista.</p>}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {files.map(({ file, task, date }, i) => (
          <article className="grid gap-2 border-t border-line pt-4" key={date + ':' + i}>
            <Preview file={file} />
            <span className="text-xs text-muted">
              {project.tasks.find((t) => t.id === task)?.title ?? 'Obra'} ·{' '}
              {file.folder || 'General'} {file.version ? '· v' + file.version : ''}
            </span>
          </article>
        ))}
      </div>
    </div>
  );
}
