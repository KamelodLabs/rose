'use client';
import Link from 'next/link';
import { useState, useRef, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Workspace, RecordEntry } from './journal';
import { issueCode } from '@/shared/lib/record-labels';

type Row = { title: string; detail: string; href: string };
export function activityRows(items: Workspace['activities']): Row[] {
  return items.map((a) => ({
    title: a.name,
    detail: [a.program, a.underWay ? 'Hoy' : '', a.critical ? 'Ruta crítica' : '']
      .filter(Boolean)
      .join(' · '),
    href: '/campo?actividad=' + encodeURIComponent(JSON.stringify([a.program, a.name])),
  }));
}
export function incidentRows(items: Workspace['issues']): Row[] {
  return items.map((i) => ({
    title: i.title,
    detail: issueCode(i.number) + ' · ' + i.place,
    href: '/evidencia?incidencia=' + i.number,
  }));
}
export function recordRows(items: RecordEntry[]): Row[] {
  return items.map((r) => ({
    title: r.title,
    detail: new Date(r.at).toLocaleDateString('es-MX') + ' · ' + r.body.slice(0, 120),
    href:
      (r.control ? '/resumen?vista=control#' : r.type === 'campo' ? '/campo#' : '/alertas#') + r.id,
  }));
}
type Props = { label: string; rows: Row[]; href: string; children?: ReactNode };
export function Records({ label, rows, href, children }: Props) {
  const [open, show] = useState(false);
  const origin = useRef<HTMLButtonElement>(null);
  function close() {
    show(false);
    origin.current?.focus({ preventScroll: true });
  }
  return (
    <>
      <button ref={origin} aria-haspopup="dialog" onClick={() => show(true)}>
        {children ?? (
          <>
            <span className="block text-sm text-muted">{label}</span>
            <strong className="mt-2 block font-display text-3xl tabular-nums">{rows.length}</strong>
          </>
        )}
      </button>
      {open &&
        createPortal(<Reader label={label} rows={rows} href={href} close={close} />, document.body)}
    </>
  );
}
function Reader({ label, rows, href, close }: Props & { close: () => void }) {
  const [query, search] = useState('');
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (dialog.showModal) dialog.showModal();
    else dialog.open = true;
    return () => dialog.close?.();
  }, []);
  function dismiss() {
    ref.current?.close?.();
    close();
  }
  const shown = rows.filter((r) =>
    (r.title + ' ' + r.detail).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className="record-reader"
      onCancel={(event) => {
        // Dismiss natively before focusing the opener: it is inert while the modal is open.
        event.preventDefault();
        dismiss();
      }}
    >
      <div className="station-tools">
        <h2 className="font-display font-semibold text-lg">
          {label} · {rows.length}
        </h2>
        <button className="p-2 text-sm" onClick={dismiss}>
          Cerrar
        </button>
      </div>
      {rows.length > 4 && (
        <input
          type="search"
          aria-label="Buscar registros"
          placeholder="Buscar registros"
          value={query}
          onChange={(e) => search(e.target.value)}
          className="studio-input"
        />
      )}
      <ul>
        {shown.map((r, i) => (
          <li key={i}>
            <Link href={r.href} onClick={dismiss}>
              {r.title}
              <small>{r.detail}</small>
            </Link>
          </li>
        ))}
        {!shown.length && (
          <li className="py-4 text-muted">
            {query ? 'Sin coincidencias.' : 'No hay registros para esta selección.'}
          </li>
        )}
      </ul>
      <Link className="font-medium text-sm text-agent" href={href} onClick={dismiss}>
        Abrir sección →
      </Link>
    </dialog>
  );
}
