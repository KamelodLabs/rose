'use client';
import { useState, useRef, useEffect } from 'react';
import { AttachmentPhoto, fileURL, mime } from '@/shared/continuity/attachment';
import type { FileRef } from '@/shared/continuity/project';

import type { Location } from './sheet-citation';
import { technical, technicalTypes } from './formats';
import { PdfReader } from './pdf-reader';
import { TechnicalPreview } from './technical-preview';
import { Button } from '@/shared/ui/button';

export function Preview({
  file,
  label = file.name,
  pageNumber,
  location,
}: {
  file: FileRef;
  label?: string;
  pageNumber?: number;
  location?: Location;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [show, setShow] = useState(false);
  const url = fileURL(file);
  return (
    <>
      <button
        type="button"
        aria-label={label}
        data-format={technical(file.name).toUpperCase() || 'PDF'}
        className="grid max-w-48 gap-1 text-left text-sm font-medium"
        onClick={() => {
          setShow(true);
          ref.current?.showModal();
        }}
      >
        {file.image && (
          <span aria-hidden="true">
            <AttachmentPhoto file={file} className="h-32 w-full rounded-lg object-cover" />
          </span>
        )}
        <span className="truncate">{label}</span>
      </button>
      <dialog
        ref={ref}
        onClose={() => setShow(false)}
        aria-label={'Vista previa: ' + label}
        className="m-auto max-h-[90dvh] max-w-[94vw] rounded-xl bg-canvas p-4 text-ink backdrop:bg-black/50"
      >
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <div className="grow break-all">
            <strong>{label}</strong>
            {label !== file.name && <p className="text-sm text-muted">{file.name}</p>}
          </div>
          <a href={url} download={file.name} className="text-sm underline">
            Descargar
          </a>
          <Button variant="secondary" size="sm" onClick={() => ref.current?.close()}>
            Cerrar
          </Button>
        </div>
        {technical(file.name) ? (
          show && <TechnicalPreview location={location} file={file} />
        ) : file.image ? (
          <AttachmentPhoto
            file={file}
            alt="Vista ampliada"
            className="max-h-[72dvh] w-auto object-contain"
          />
        ) : (
          show && <PdfReader data={file.data} initial={pageNumber ?? 1} />
        )}
      </dialog>
    </>
  );
}
export function Upload({
  documents = false,
  select,
  camera,
  label,
  loading,
}: {
  documents?: boolean;
  select: (file: FileRef) => void;
  label: string;
  camera?: boolean;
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
    const type =
      mime(file.name) ?? (documents && technical(file.name) ? 'application/octet-stream' : '');
    if (!type || !file.size || file.size > 10485760) {
      setError(
        documents
          ? 'Elige un archivo compatible de hasta 10 MB.'
          : 'Usa una imagen o un PDF de hasta 10 MB.',
      );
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
          capture={camera ? 'environment' : undefined}
          accept={camera ? 'image/*' : accepted(documents)}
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

export function accepted(documents: boolean) {
  const media = '.jpeg,.jpg,.png,.webp,.heic,.pdf';
  return documents ? media + ',.' + technicalTypes.join(',.') : media;
}
