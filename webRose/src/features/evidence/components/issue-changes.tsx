'use client';

import { useState, type ClipboardEvent, type DragEvent } from 'react';
import { Button } from '@/shared/ui/button';
import { imagesIn } from '../hooks/use-page-shortcuts';
import { usePhotoPicks } from '../hooks/use-photo-picks';
import { useRecordForm } from '../hooks/use-record-form';
import {
  changesFrom,
  CLOSING_PHOTOS_MAX,
  issueCode,
  type Issue,
  type IssueChange,
  type ReportAction,
} from '../model/issue';
import { FormError } from './form-error';
import { PhotoField } from './photo-field';
import { RecordBar } from './record-bar';
import { NoteField } from './report-fields';

type ChangeProps = { issue: Issue; change: ReportAction };

/** Which incidencia and what change, sent with the record. */
function ChangeFields({ issue, kind }: { issue: Issue; kind: IssueChange }) {
  return (
    <>
      <input type="hidden" name="issueId" value={issue.id} />
      <input type="hidden" name="change" value={kind} />
    </>
  );
}

/**
 * Attending an open incidencia: one click. It does not ask for the device's place; it stamps the
 * last one the page got, if recent.
 */
function AttendForm({ issue, change }: ChangeProps) {
  const form = useRecordForm({ action: change, idName: 'eventId', live: false, onSaved: () => {} });
  return (
    <form action={form.submit} className="contents">
      <ChangeFields issue={issue} kind="attend" />
      <Button type="submit" size="sm" variant="secondary" icon="clock" disabled={form.pending}>
        {form.pending ? 'Guardando' : 'Atender'}
      </Button>
      {form.state.status === 'error' ? <FormError>{form.state.message}</FormError> : null}
    </form>
  );
}

type OpenFormProps = ChangeProps & { onDone: () => void };

/**
 * Closing it, with a photo of how it was left (DEC-032) and, if it helps, how it was solved.
 * Photos dropped or pasted on it go into it, not into a report.
 */
function CloseForm({ issue, change, onDone }: OpenFormProps) {
  const photos = usePhotoPicks(CLOSING_PHOTOS_MAX);
  const [note, setNote] = useState('');
  const form = useRecordForm({
    action: change,
    idName: 'eventId',
    photos: photos.picks,
    onSaved: onDone,
  });
  const takeDrop = (event: DragEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.type === 'drop') photos.add(imagesIn(event.dataTransfer));
  };
  const takePaste = (event: ClipboardEvent<HTMLFormElement>) => {
    const images = imagesIn(event.clipboardData);
    if (images.length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    photos.add(images);
  };
  return (
    <form
      action={form.submit}
      onDragOver={takeDrop}
      onDrop={takeDrop}
      onPaste={takePaste}
      aria-label={`Cerrar ${issueCode(issue.number)}`}
      className="change-form rise"
    >
      <ChangeFields issue={issue} kind="close" />
      <PhotoField
        label="Cómo quedó"
        picks={photos.picks}
        max={CLOSING_PHOTOS_MAX}
        onFiles={photos.add}
        onRemove={photos.remove}
        hint={`Hasta ${CLOSING_PHOTOS_MAX} fotos de cómo quedó.`}
      />
      <NoteField
        label="Cómo se resolvió"
        value={note}
        onChange={setNote}
        placeholder="Opcional: qué se hizo y quién lo hizo"
      />
      {form.state.status === 'error' ? <FormError>{form.state.message}</FormError> : null}
      <RecordBar
        fix={form.fix}
        device={form.device}
        label="Para cerrar"
        requirements={[{ label: 'Foto de cómo quedó', done: photos.picks.length > 0 }]}
        action={{ label: 'Cerrar incidencia', icon: 'circle-check' }}
        pending={form.pending}
        onCancel={onDone}
      />
    </form>
  );
}

/** Why an incidencia closed is commonly opened again, a click to start from. */
const REOPEN_REASONS = [
  'Volvió a aparecer',
  'La reparación no quedó',
  'Se cerró por error',
] as const;

/** Reopening a closed one, saying why (DEC-032). */
function ReopenForm({ issue, change, onDone }: OpenFormProps) {
  const [note, setNote] = useState('');
  const form = useRecordForm({ action: change, idName: 'eventId', onSaved: onDone });
  return (
    <form
      action={form.submit}
      aria-label={`Reabrir ${issueCode(issue.number)}`}
      className="change-form rise"
    >
      <ChangeFields issue={issue} kind="reopen" />
      <NoteField
        label="Por qué se reabre"
        value={note}
        onChange={setNote}
        placeholder="Ej. la grieta volvió a abrirse tras el colado"
        suggestions={REOPEN_REASONS}
        required
      />
      {form.state.status === 'error' ? <FormError>{form.state.message}</FormError> : null}
      <RecordBar
        fix={form.fix}
        device={form.device}
        label="Para reabrir"
        requirements={[{ label: 'Por qué', done: note.trim() !== '' }]}
        action={{ label: 'Reabrir', icon: 'refresh-cw' }}
        pending={form.pending}
        onCancel={onDone}
      />
    </form>
  );
}

/**
 * What can be done to the incidencia in its state (DEC-032): attend or close it while open, close
 * it while attended, reopen it once closed. Closing and reopening open their form in place, whose
 * action is the primary one; the page keeps its own, reporting, as its only filled button.
 */
export function IssueChanges({ issue, change }: ChangeProps) {
  const [open, setOpen] = useState<'close' | 'reopen' | null>(null);
  const done = () => setOpen(null);
  if (open === 'close') return <CloseForm issue={issue} change={change} onDone={done} />;
  if (open === 'reopen') return <ReopenForm issue={issue} change={change} onDone={done} />;
  const changes = changesFrom(issue.status);
  return (
    <div role="group" aria-label="Acciones" className="flex flex-wrap items-center gap-2">
      {changes.includes('attend') ? <AttendForm issue={issue} change={change} /> : null}
      {changes.includes('close') ? (
        <Button size="sm" variant="secondary" icon="circle-check" onClick={() => setOpen('close')}>
          Cerrar
        </Button>
      ) : null}
      {changes.includes('reopen') ? (
        <Button size="sm" variant="secondary" icon="refresh-cw" onClick={() => setOpen('reopen')}>
          Reabrir
        </Button>
      ) : null}
    </div>
  );
}
