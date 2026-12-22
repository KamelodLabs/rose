import { useState } from 'react';
import Link from 'next/link';
import {
  periodCount,
  authorize,
  checkMaintenance,
  maintenance,
  type ToolSession,
} from '@rose/plan-review';
import { booking } from '@/shared/continuity/calendar';
import type { SharedProject } from '@/shared/continuity/project';
import { Button } from '@/shared/ui/button';
import { usePage } from './window';

type Period = NonNullable<ReturnType<typeof checkMaintenance>>[number];
function PeriodReview({ row }: { row: Period }) {
  const page = usePage(row.matches, 'Reservas', String(row.line));
  return (
    <section className="grid gap-2 border-t border-line py-3">
      <h3 className="font-semibold break-words">
        {row.resource} · {row.detail}
      </h3>
      <p className="text-xs text-muted">
        Línea {row.line} · {row.from} – {row.due}
      </p>
      {page.controls}
      {page.items.map((t) => (
        <Link
          key={t.id}
          className="py-2 underline"
          href={'/programa?tarea=' + encodeURIComponent(t.id)}
        >
          {t.date} · {t.title} →
        </Link>
      ))}
    </section>
  );
}
export function Maintenance({ project }: { project: SharedProject }) {
  const [open, set] = useState(false);
  const [draft, edit] = useState('');
  const [session, save] = useState<ToolSession>({ log: [] });
  const { errors, periods } = maintenance(draft);
  function permit(source: string) {
    save(authorize(source, session, new Date().toLocaleTimeString('es')));
    edit('');
  }
  function close() {
    if (session.source) permit('');
    set(false);
  }
  const rows = open ? checkMaintenance(session, () => project.tasks.map(booking)) : undefined;
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => set(true)}>
        Herramientas
      </Button>
      {open && (
        <dialog
          aria-label="Herramientas de Dosp"
          ref={(node) => {
            if (node && !node.open) node.showModal();
          }}
          onCancel={close}
          className="fixed inset-0 m-auto max-h-[85dvh] w-[min(34rem,94vw)] rounded-2xl border border-line bg-canvas p-5 text-ink shadow-lg backdrop:bg-black/30"
        >
          <div className="grid gap-4 text-sm">
            <header className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-muted">Dosp · {project.name}</p>
                <h2 className="text-lg font-semibold">Mantenimiento de equipos</h2>
              </div>
              <Button size="sm" variant="secondary" onClick={close}>
                Cerrar
              </Button>
            </header>
            <p>
              Conector MCP simulado en este dispositivo. Dosp cruza el calendario del proveedor con
              las reservas pendientes. No envía datos ni cambia el programa.
            </p>
            {rows ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong>Lectura activa · {periodCount(rows.length)}</strong>
                  <Button variant="secondary" onClick={() => permit('')}>
                    Retirar acceso
                  </Button>
                </div>
                <p>
                  Primera coincidencia laborable por actividad. Al retirar acceso se descartan los
                  datos del proveedor.
                </p>
                {rows.map((row) => (
                  <PeriodReview key={row.line} row={row} />
                ))}
              </>
            ) : (
              <>
                <label>
                  Equipo, inicio y fin opcional · Una línea por periodo
                  <textarea
                    className="mt-2 block w-full rounded-control border border-line bg-raised p-3"
                    rows={4}
                    maxLength={8000}
                    placeholder="Grúa 1,2026-12-21,2026-12-24"
                    value={draft}
                    onChange={(e) => edit(e.target.value)}
                  />
                </label>
                {draft && errors.length > 0 && <p role="alert">{errors[0]}</p>}
                <p>
                  Permite leer nombres, fechas, calendarios y equipos de esta obra hasta cerrar el
                  panel.
                </p>
                <Button disabled={!!errors.length} onClick={() => permit(draft)}>
                  Autorizar y revisar · {periods.length}
                </Button>
              </>
            )}
            {session.log.length > 0 && (
              <footer className="grid gap-1 text-xs text-muted">
                <strong>Actividad de esta sesión</strong>
                {session.log.map((line, i) => (
                  <p key={i}>{line}</p>
                ))}
              </footer>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}
