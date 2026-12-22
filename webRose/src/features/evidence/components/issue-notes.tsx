'use client';

import { useState, type CSSProperties } from 'react';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { ArmButton } from '@/shared/ui/requirements';
import { modifierKey, submitOnShortcut } from '../hooks/use-page-shortcuts';
import { useRecordForm, type Saved } from '../hooks/use-record-form';
import { formatMoment } from '../model/format';
import {
  ISSUE_NOTE_MAX,
  issueCode,
  marksOf,
  notesOf,
  photosOf,
  type Issue,
  type IssueEvent,
  type MarkedNote,
  type ReportAction,
} from '../model/issue';
import { blankBlock, writeNote, type NoteBlock } from '../model/note-blocks';
import { FormError } from './form-error';
import { NoteBody } from './note-body';
import { NoteEditor } from './note-editor';
import { useInspect } from './photo-inspector';
import { cropData, MarkCrop } from './photo-marks';

/**
 * The notes left on an incidencia (DEC-034), oldest first, as its bitácora: each a record of its
 * history, with the device and the hour it was left from, and none is edited or deleted. A thread
 * runs down their marks: a note left with the brush (DEC-035) carries its mark's number in its ink,
 * the same number as its pin on the photo, and the part of the photo round its mark, which opens
 * the inspector on it; the others, a grain of Glacial. Under them, a note to leave, written in
 * blocks as in Notion (note-editor.tsx), or started from a photo with the brush.
 */

/** The anchor of a note in the thread, for a pin on the photo to bring it into view. */
export function noteAnchor(id: string): string {
  return `nota-${id}`;
}

type NoteCardProps = {
  issue: Issue;
  note: IssueEvent;
  marked: MarkedNote | null;
  today: string;
  fresh?: boolean;
  order?: number;
  /**
   * In a glance at the incidencia: the last note, said as such. The glance's copy takes no anchor:
   * the detail's thread owns it, for a pin to bring it into view there.
   */
  last?: boolean;
};

type NoteCropProps = { issue: Issue; note: IssueEvent; marked: MarkedNote | null };

/** The part of the photo round a note's mark, which opens the inspector on it. */
function NoteCrop({ issue, note, marked }: NoteCropProps) {
  const inspect = useInspect();
  const photo = marked && photosOf(issue).find((each) => each.id === marked.mark.photoId);
  if (!marked || !photo) return null;
  return (
    <button
      type="button"
      data-photo={photo.id}
      data-crop={cropData(marked)}
      aria-label={`Ver la marca ${marked.number} en ${photo.name}`}
      onClick={(event) => inspect(issue, photo.id, event.currentTarget, { focus: note.id })}
      className="note__crop"
    >
      <MarkCrop photo={photo} marked={marked} />
      <span aria-hidden="true" className="photo-tile__frame" />
    </button>
  );
}

/** A note of the thread: its mark or its grain, who left it from what and when, and what it says. */
export function NoteCard({ issue, note, marked, today, fresh, order, last }: NoteCardProps) {
  return (
    <li
      id={last ? undefined : noteAnchor(note.id)}
      className="note"
      data-ink={marked?.mark.ink}
      data-fresh={fresh ? '' : undefined}
      style={{ '--i': order } as CSSProperties}
    >
      <span aria-hidden="true" className="note__dot numeric">
        {marked?.number}
      </span>
      <div className="note__card">
        <p className="note__meta">
          {last ? <span className="note__label">Última nota</span> : null}
          <span className="note__who">{note.device}</span>
          <time dateTime={note.capturedAt} className="note__when">
            {formatMoment(note.capturedAt, today)}
          </time>
        </p>
        <div className="note__content">
          <NoteCrop issue={issue} note={note} marked={marked} />
          <NoteBody text={note.note ?? ''} className="note__body" />
        </div>
      </div>
    </li>
  );
}

type ComposerProps = { issue: Issue; change: ReportAction; onSaved: (saved: Saved) => void };

/**
 * A note to leave: its blocks; the brush, which opens the inspector on the first photo to point at
 * what the note says; and once something is written, its room left, discarding it and saving it
 * (⌘/Ctrl + Enter too). It stamps the device and the last place the page got, if recent, without
 * asking for the place again.
 */
function NoteComposer({ issue, change, onSaved }: ComposerProps) {
  const inspect = useInspect();
  const [blocks, setBlocks] = useState<NoteBlock[]>(() => [blankBlock()]);
  const form = useRecordForm({ action: change, idName: 'eventId', live: false, onSaved });
  const note = writeNote(blocks);
  const ready = note !== '' && note.length <= ISSUE_NOTE_MAX;
  const [first] = photosOf(issue);
  return (
    <form
      action={form.submit}
      onKeyDown={submitOnShortcut(ready && !form.pending)}
      aria-label={`Nota en ${issueCode(issue.number)}`}
      className="field note-composer"
      data-filled={note ? '' : undefined}
    >
      <input type="hidden" name="issueId" value={issue.id} />
      <input type="hidden" name="change" value="note" />
      <input type="hidden" name="note" value={note} />
      <NoteEditor
        blocks={blocks}
        onChange={setBlocks}
        label="Nota"
        placeholder="Deja una nota: qué se hizo, qué falta, a quién se avisó"
      />
      <div className="note-composer__foot">
        {first && !note ? (
          <button
            type="button"
            onClick={(event) => inspect(issue, first.id, event.currentTarget, { marking: true })}
            className="note-composer__tool"
          >
            <Icon name="brush" size={16} />
            Señalar en una foto
          </button>
        ) : null}
        {note ? (
          <div className="note-composer__save">
            <p className="note-composer__hint">
              <span className="keys-only">/ da formato · </span>
              <span className="numeric" data-over={note.length > ISSUE_NOTE_MAX ? '' : undefined}>
                {note.length}/{ISSUE_NOTE_MAX}
              </span>
            </p>
            <Button
              size="sm"
              variant="ghost"
              disabled={form.pending}
              onClick={() => setBlocks([blankBlock()])}
            >
              Descartar
            </Button>
            <ArmButton
              label="Guardar nota"
              ready={ready}
              pending={form.pending}
              shortcut={`${modifierKey()} ↵`}
            />
          </div>
        ) : null}
      </div>
      {form.state.status === 'error' ? <FormError>{form.state.message}</FormError> : null}
    </form>
  );
}

type IssueNotesProps = { issue: Issue; change: ReportAction; today: string };

/** The incidencia's notes and the one to leave; the one just left lands lit in Glacial. */
export function IssueNotes({ issue, change, today }: IssueNotesProps) {
  const notes = notesOf(issue.events);
  const marks = marksOf(issue);
  const [left, setLeft] = useState<string | null>(null);
  return (
    <section aria-label="Notas" className="issue-notes">
      <h3 className="issue-section-heading">
        Notas
        {notes.length > 0 ? (
          <span key={notes.length} className="odometer numeric issue-section-heading__count">
            {notes.length}
          </span>
        ) : null}
      </h3>
      {notes.length > 0 ? (
        <ol className="notes">
          {notes.map((note, order) => (
            <NoteCard
              key={note.id}
              issue={issue}
              note={note}
              marked={marks.find((marked) => marked.note.id === note.id) ?? null}
              today={today}
              fresh={note.id === left}
              order={order}
            />
          ))}
        </ol>
      ) : null}
      <NoteComposer
        key={left ?? 'first'}
        issue={issue}
        change={change}
        onSaved={(saved) => setLeft(saved.record)}
      />
    </section>
  );
}
