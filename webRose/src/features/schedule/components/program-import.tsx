'use client';

import {
  startTransition,
  useActionState,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from 'react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { idleImport, type ImportAction, type ImportPreview } from '../model/import-state';
import { formatDays, formatMoney } from '../model/program-format';

const ACCEPT = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function CheckBadge({ check }: { check: ImportPreview['check'] }) {
  if (check.periodSums === 'match') {
    return <Badge tone="success">Las sumas por periodo cuadran con la hoja</Badge>;
  }
  if (check.periodSums === 'mismatch') {
    return (
      <Badge tone="warning">
        Las sumas por periodo no cuadran: hasta {formatMoney(check.largestGap, true)} de diferencia
      </Badge>
    );
  }
  return <Badge>La hoja no trae sumas por periodo para comprobar</Badge>;
}

function Swatch({ label, color }: { label: string; color: string | null }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="h-3 w-5 rounded-[4px] border border-line"
        style={{ background: color ?? 'transparent' }}
        aria-hidden="true"
      />
      {label}
      {color ? null : ' (color sin resolver)'}
    </span>
  );
}

type PreviewPanelProps = {
  preview: ImportPreview;
  pending: boolean;
  startsOn: string;
  onStartsOn: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
};

function PreviewPanel({
  preview,
  pending,
  startsOn,
  onStartsOn,
  onSave,
  onCancel,
}: PreviewPanelProps) {
  return (
    <section
      className="mx-4 mb-4 rounded-container border border-line bg-raised p-4"
      aria-labelledby="lectura-title"
    >
      <h3 id="lectura-title" className="text-sm font-semibold text-ink">
        Revisa la lectura antes de guardar
      </h3>
      <p className="mt-1 text-xs text-muted">
        {preview.fileName} · hoja {preview.sheetName}
      </p>
      <p className="numeric mt-3 text-[13px] text-ink">
        {preview.activities} actividades · {preview.critical} sin holgura · termina el día{' '}
        {preview.endDay} de {preview.totalDays} · {preview.periods} periodos
        {preview.cost === null ? '' : ` · ${formatMoney(preview.cost, true)}`}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
        <CheckBadge check={preview.check} />
        <span>Así leímos las barras:</span>
        <Swatch label="Ejecución" color={preview.colors.execution} />
        {preview.colors.float || preview.colors.execution ? (
          <Swatch label="Holgura" color={preview.colors.float} />
        ) : null}
      </div>
      {preview.warnings.length > 0 ? (
        <ul className="mt-3 space-y-1 text-xs">
          {preview.warnings.map((warning) => (
            <li key={`${warning.code}-${warning.cell}`} className="flex gap-2">
              <Icon
                name="info"
                size={14}
                className={warning.level === 'warning' ? 'text-warning' : 'text-muted'}
              />
              <span className={warning.level === 'warning' ? 'text-ink' : 'text-muted'}>
                {warning.cell ? `${warning.cell}: ` : ''}
                {warning.message}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          Fecha de inicio (opcional)
          <input
            type="date"
            value={startsOn}
            onChange={(event) => onStartsOn(event.target.value)}
            className="h-9 rounded-control border border-control-line bg-surface px-2 text-[13px] text-ink"
          />
        </label>
        <Button size="sm" onClick={onSave} disabled={pending}>
          {pending ? 'Guardando…' : 'Guardar como nueva revisión'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} disabled={pending}>
          Cancelar
        </Button>
      </div>
      <p className="mt-2 text-[11px] text-muted">
        Sin fecha de inicio el programa se muestra en días ({formatDays(preview.totalDays)} en
        total).
      </p>
    </section>
  );
}

type ProgramImportProps = {
  action: ImportAction;
  heading: ReactNode;
  /** Status and actions shown before the upload button, such as the export. */
  tools?: ReactNode;
  hasProgram: boolean;
};

/** Uploads the program's Excel: reads it, shows what was read, and saves it as a new revision. */
export function ProgramImport({ action, heading, tools, hasProgram }: ProgramImportProps) {
  const [state, dispatch, pending] = useActionState(action, idleImport);
  const [file, setFile] = useState<File | null>(null);
  const [startsOn, setStartsOn] = useState('');
  const [dismissed, setDismissed] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function send(intent: 'preview' | 'save', chosen: File) {
    const data = new FormData();
    data.set('file', chosen);
    data.set('intent', intent);
    if (startsOn) data.set('startsOn', startsOn);
    startTransition(() => dispatch(data));
  }

  function choose(chosen: File | undefined) {
    if (!chosen) return;
    setFile(chosen);
    setDismissed(false);
    send('preview', chosen);
  }

  const pick = (
    <Button
      icon="upload"
      size="sm"
      variant={hasProgram ? 'secondary' : 'primary'}
      disabled={pending}
      onClick={() => input.current?.click()}
    >
      {hasProgram ? 'Subir nueva revisión' : 'Subir programa (.xlsx)'}
    </Button>
  );

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-label="Archivo del programa de obra"
        onChange={(event) => {
          choose(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        {heading}
        <div className="flex flex-wrap items-center gap-2">
          {tools}
          {hasProgram ? pick : null}
        </div>
      </div>
      {hasProgram ? null : <DropZone onFile={choose}>{pick}</DropZone>}
      <div aria-live="polite">
        {state.status === 'error' ? (
          <p
            role="alert"
            className="mx-4 mb-4 rounded-control border border-danger/25 bg-danger-bg px-3 py-2 text-xs text-danger"
          >
            {state.message}
          </p>
        ) : null}
        {state.status === 'saved' ? (
          <p className="mx-4 mb-4 text-xs text-success">
            Revisión {state.revision} guardada desde {state.fileName}.
          </p>
        ) : null}
      </div>
      {state.status === 'preview' && !dismissed && file ? (
        <PreviewPanel
          preview={state.preview}
          pending={pending}
          startsOn={startsOn}
          onStartsOn={setStartsOn}
          onSave={() => send('save', file)}
          onCancel={() => setDismissed(true)}
        />
      ) : null}
    </div>
  );
}

function DropZone({
  onFile,
  children,
}: {
  onFile: (file: File | undefined) => void;
  children: ReactNode;
}) {
  const [over, setOver] = useState(false);
  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setOver(false);
    onFile(event.dataTransfer.files[0]);
  }
  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={`mx-4 mb-4 flex flex-col items-start gap-3 rounded-container border border-dashed p-5 transition-colors duration-180 ${over ? 'border-focus bg-context' : 'border-line bg-raised/60'}`}
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-control bg-surface text-muted">
        <Icon name="gantt" size={18} />
      </span>
      <div>
        <p className="text-sm font-semibold text-ink">
          Arrastra aquí el Excel del programa de obra
        </p>
        <p className="mt-1 max-w-[60ch] text-xs leading-relaxed text-muted">
          Duspine lee programas de barras: una fila por actividad con DURACIÓN y COSTO, los periodos
          en días (1-20, 21-40…) y las barras pintadas. Antes de guardar te mostramos lo que leyó.
        </p>
      </div>
      {children}
    </div>
  );
}
