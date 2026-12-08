'use client';

import { usePathname, useRouter } from 'next/navigation';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from 'react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import {
  idleImport,
  PROGRAM_NAME_MAX,
  suggestedProgramName,
  type ImportAction,
  type ImportPreview,
  type ImportState,
} from '../model/import-state';
import type { ProgramSummary } from '../model/program';
import { formatDays, formatMoney } from '../model/program-format';
import { ProgramPicker } from './program-picker';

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

/** What was read from the file, with the row that saves it (`children`). */
function PreviewPanel({ preview, children }: { preview: ImportPreview; children: ReactNode }) {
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
      {children}
      <p className="mt-2 text-[11px] text-muted">
        Sin fecha de inicio el programa se muestra en días ({formatDays(preview.totalDays)} en
        total).
      </p>
    </section>
  );
}

type ProgramImportProps = {
  action: ImportAction;
  /** The obra's programs and the one in view; none before the first upload. */
  programs: ProgramSummary[];
  currentId: string | null;
  heading: ReactNode;
  /** Status and actions shown before the upload button, such as the export. */
  tools?: ReactNode;
};

/**
 * After a new program is saved the page still shows the program it had in view, so it moves to the
 * new one; a new revision of the program in view needs nothing.
 */
function useShowSaved(state: ImportState, currentId: string | null) {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (state.status === 'saved' && state.programId !== currentId) {
      router.replace(`${pathname}?programa=${state.programId}`, { scroll: false });
    }
  }, [state, currentId, pathname, router]);
}

function ImportStatus({ state }: { state: ImportState }) {
  return (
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
  );
}

function NameField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted">
      Nombre del programa
      <input
        type="text"
        required
        maxLength={PROGRAM_NAME_MAX}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-64 max-w-full rounded-control border border-control-line bg-surface px-2 text-[13px] text-ink"
      />
    </label>
  );
}

type SaveRowProps = {
  /** The program the upload revises; `null` when it makes a new one, named here. */
  revising: ProgramSummary | null;
  programName: string;
  onProgramName: (value: string) => void;
  startsOn: string;
  onStartsOn: (value: string) => void;
  pending: boolean;
  onSave: () => void;
  onCancel: () => void;
};

/** Where the upload goes, its start date, and the buttons that save it or let it go. */
function SaveRow({
  revising,
  programName,
  onProgramName,
  startsOn,
  onStartsOn,
  pending,
  onSave,
  onCancel,
}: SaveRowProps) {
  const label = revising ? 'Guardar como nueva revisión' : 'Guardar como programa nuevo';
  const named = revising !== null || programName.trim() !== '';
  return (
    <div className="mt-4 flex flex-wrap items-end gap-3">
      {revising ? (
        <p className="pb-2 text-xs text-muted">
          Nueva revisión de <span className="font-medium text-ink">{revising.name}</span>
        </p>
      ) : (
        <NameField value={programName} onChange={onProgramName} />
      )}
      <label className="flex flex-col gap-1 text-xs text-muted">
        Fecha de inicio (opcional)
        <input
          type="date"
          value={startsOn}
          onChange={(event) => onStartsOn(event.target.value)}
          className="h-9 rounded-control border border-control-line bg-surface px-2 text-[13px] text-ink"
        />
      </label>
      <Button size="sm" onClick={onSave} disabled={pending || !named}>
        {pending ? 'Guardando…' : label}
      </Button>
      <Button size="sm" variant="ghost" onClick={onCancel} disabled={pending}>
        Cancelar
      </Button>
    </div>
  );
}

function PickButton({
  first,
  pending,
  onClick,
}: {
  first: boolean;
  pending: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      icon="upload"
      size="sm"
      variant={first ? 'primary' : 'secondary'}
      disabled={pending}
      onClick={onClick}
    >
      {first ? 'Subir programa (.xlsx)' : 'Subir nueva revisión'}
    </Button>
  );
}

type UploadBarProps = {
  programs: ProgramSummary[];
  current: ProgramSummary | null;
  heading: ReactNode;
  tools: ReactNode;
  pick: ReactNode;
  pending: boolean;
  onNew: () => void;
};

/**
 * The card's one row: the program picker over its revision line (stacked, so a long name never
 * pushes the actions onto a second line), then status and actions.
 */
function UploadBar({ programs, current, heading, tools, pick, pending, onNew }: UploadBarProps) {
  return (
    <div className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex min-w-0 flex-col items-start gap-0.5">
        {current ? (
          <ProgramPicker
            programs={programs}
            currentId={current.id}
            onNew={onNew}
            disabled={pending}
          />
        ) : null}
        {heading}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {tools}
        {current ? pick : null}
      </div>
    </div>
  );
}

/**
 * Uploads a program's Excel: reads it, shows what was read, and saves it as the next revision of
 * the program in view or, from "Nuevo programa" (and for the obra's first), as a new program.
 */
export function ProgramImport({ action, programs, currentId, heading, tools }: ProgramImportProps) {
  const [state, dispatch, pending] = useActionState(action, idleImport);
  const [file, setFile] = useState<File | null>(null);
  const [startsOn, setStartsOn] = useState('');
  const [dismissed, setDismissed] = useState(false);
  const [creating, setCreating] = useState(currentId === null);
  const [programName, setProgramName] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useShowSaved(state, currentId);
  const current = programs.find((program) => program.id === currentId) ?? null;
  // The program the next upload revises; `null` when it makes a new one.
  const revising = creating ? null : current;

  function send(intent: 'preview' | 'save', chosen: File) {
    const data = new FormData();
    data.set('file', chosen);
    data.set('intent', intent);
    if (startsOn) data.set('startsOn', startsOn);
    if (revising) data.set('programId', revising.id);
    else data.set('programName', programName);
    startTransition(() => dispatch(data));
  }

  function choose(chosen: File | undefined) {
    if (!chosen) return;
    setFile(chosen);
    setDismissed(false);
    setProgramName(suggestedProgramName(chosen.name));
    send('preview', chosen);
  }

  function pickFile(forNewProgram: boolean) {
    setCreating(forNewProgram);
    input.current?.click();
  }

  const pick = (
    <PickButton first={current === null} pending={pending} onClick={() => pickFile(!current)} />
  );
  const preview = state.status === 'preview' && !dismissed ? state.preview : null;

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
      <UploadBar
        programs={programs}
        current={current}
        heading={heading}
        tools={tools}
        pick={pick}
        pending={pending}
        onNew={() => pickFile(true)}
      />
      {current ? null : <DropZone onFile={choose}>{pick}</DropZone>}
      <ImportStatus state={state} />
      {preview && file ? (
        <PreviewPanel preview={preview}>
          <SaveRow
            revising={revising}
            programName={programName}
            onProgramName={setProgramName}
            startsOn={startsOn}
            onStartsOn={setStartsOn}
            pending={pending}
            onSave={() => send('save', file)}
            onCancel={() => setDismissed(true)}
          />
        </PreviewPanel>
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
