'use client';

import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import { Button } from '@/shared/ui/button';
import { ArmButton } from '@/shared/ui/requirements';
import { modifierKey } from '../hooks/use-page-shortcuts';
import { useRecordForm, type Saved } from '../hooks/use-record-form';
import { formatMoment } from '../model/format';
import {
  ISSUE_NOTE_MAX,
  issueCode,
  notesOf,
  type Issue,
  type IssueEvent,
  type ReportAction,
} from '../model/issue';
import {
  blankBlock,
  groupBlocks,
  readNote,
  writeNote,
  type BlockGroup,
  type NoteBlock,
} from '../model/note-blocks';
import { FormError } from './form-error';
import { NoteEditor } from './note-editor';

/**
 * The notes left on an incidencia (DEC-034), oldest first, as a bitácora: each is a record of its
 * history, with the hour and the device it was left from, and none is edited or deleted. Under them,
 * a note to leave, written in blocks as in Notion (note-editor.tsx).
 */

/** A run of blocks of a note, set as it was written. */
function Blocks({ group }: { group: BlockGroup }) {
  const [first] = group.blocks;
  if (group.kind === 'bullet' || group.kind === 'number') {
    const List = group.kind === 'bullet' ? 'ul' : 'ol';
    return (
      <List>
        {group.blocks.map((block) => (
          <li key={block.id}>{block.text}</li>
        ))}
      </List>
    );
  }
  if (!first?.text) return <p aria-hidden="true" className="note-body__gap" />;
  if (group.kind === 'heading') return <p className="note-body__heading">{first.text}</p>;
  if (group.kind === 'quote') return <blockquote>{first.text}</blockquote>;
  return <p>{first.text}</p>;
}

/** A note as it was left. */
function NoteBody({ text }: { text: string }) {
  return (
    <div className="note-body">
      {groupBlocks(readNote(text)).map((group) => (
        <Blocks key={group.blocks[0]?.id} group={group} />
      ))}
    </div>
  );
}

/** A note of the thread: when and from what it was left, then what it says. */
function NoteItem({
  note,
  today,
  fresh,
  order,
}: {
  note: IssueEvent;
  today: string;
  fresh: boolean;
  order: number;
}) {
  return (
    <li
      className="note"
      data-fresh={fresh ? '' : undefined}
      style={{ '--i': order } as CSSProperties}
    >
      <p className="note__meta">
        <span aria-hidden="true" className="note__mark" />
        <time dateTime={note.capturedAt}>{formatMoment(note.capturedAt, today)}</time>
        <span aria-hidden="true">·</span>
        <span>{note.device}</span>
      </p>
      <NoteBody text={note.note ?? ''} />
    </li>
  );
}

type ComposerProps = { issue: Issue; change: ReportAction; onSaved: (saved: Saved) => void };

/**
 * A note to leave: its blocks, and once something is written, its room left, discarding it and
 * saving it (⌘/Ctrl + Enter too). It stamps the device and the last place the page got, if recent,
 * without asking for the place again.
 */
function NoteComposer({ issue, change, onSaved }: ComposerProps) {
  const [blocks, setBlocks] = useState<NoteBlock[]>(() => [blankBlock()]);
  const form = useRecordForm({ action: change, idName: 'eventId', live: false, onSaved });
  const note = writeNote(blocks);
  const ready = note !== '' && note.length <= ISSUE_NOTE_MAX;
  const key = modifierKey();
  const saveOnShortcut = (event: KeyboardEvent<HTMLFormElement>) => {
    if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    if (ready && !form.pending) event.currentTarget.requestSubmit();
  };
  return (
    <form
      action={form.submit}
      onKeyDown={saveOnShortcut}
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
      {note ? (
        <div className="note-composer__foot">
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
            shortcut={`${key} ↵`}
          />
        </div>
      ) : null}
      {form.state.status === 'error' ? <FormError>{form.state.message}</FormError> : null}
    </form>
  );
}

type IssueNotesProps = { issue: Issue; change: ReportAction; today: string };

/** The incidencia's notes and the one to leave; the one just left lands lit in Glacial. */
export function IssueNotes({ issue, change, today }: IssueNotesProps) {
  const notes = notesOf(issue.events);
  const [left, setLeft] = useState<string | null>(null);
  return (
    <section aria-label="Notas" className="issue-notes">
      <h3 className="issue-section-heading">
        Notas
        {notes.length > 0 ? (
          <span key={notes.length} className="odometer numeric inline-block text-muted">
            {notes.length}
          </span>
        ) : null}
      </h3>
      {notes.length > 0 ? (
        <ol className="notes">
          {notes.map((note, order) => (
            <NoteItem
              key={note.id}
              note={note}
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
