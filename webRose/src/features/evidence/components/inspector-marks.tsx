'use client';

import { useState, type CSSProperties } from 'react';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { ArmButton, Requirements } from '@/shared/ui/requirements';
import type { Marking } from '../hooks/use-marking';
import { modifierKey, submitOnShortcut } from '../hooks/use-page-shortcuts';
import { useRecordForm } from '../hooks/use-record-form';
import { formatMoment } from '../model/format';
import {
  ISSUE_NOTE_MAX,
  type Issue,
  type IssuePhoto,
  type MarkedNote,
  type ReportAction,
} from '../model/issue';
import { blankBlock, writeNote, type NoteBlock } from '../model/note-blocks';
import { inkLabel, MARK_INKS, pinOf, writeStrokes, type MarkInk } from '../model/photo-mark';
import { FormError } from './form-error';
import { NoteBody } from './note-body';
import { NoteEditor } from './note-editor';
import { LivePin, MarkLayer, MarkStrokes, type MarkLook } from './photo-marks';

/**
 * The inspector's marks (DEC-035). Viewing, the marks left on the photo in view draw themselves
 * over it with their numbered pins, and a pin pressed opens what its note says beside it; the one
 * the inspector was opened on stands out. With the brush in hand the marks left step back, the
 * strokes follow the pointer in the ink picked, the pin of the new mark shows the number it will
 * take, and the column beside the photo holds the inks, undo and the note that says what the mark
 * points at, saved as a note of the incidencia with its mark.
 */

type PinNoteProps = { marked: MarkedNote; today: string };

/**
 * Where a mark's note opens from its pin, at the mark's top right corner, so it leaves the mark in
 * view: to the right, down, while there is room on the right; else above, to the left, while there
 * is room above; else down to the left, over the mark, which nothing else leaves room for.
 */
function noteSide([x, y]: readonly [number, number]) {
  const left = x > 0.6;
  return { side: left ? 'left' : 'right', up: left ? y > 0.3 : y > 0.6 };
}

/** What a mark's note says, opened from its pin, where it leaves the mark in view. */
function PinNote({ marked, today }: PinNoteProps) {
  const [x, y] = pinOf(marked.mark.strokes);
  const { side, up } = noteSide([x, y]);
  const { note } = marked;
  return (
    <div
      role="note"
      aria-label={`Nota de la marca ${marked.number}`}
      className="mark-note"
      data-side={side}
      data-up={up ? '' : undefined}
      style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
    >
      <p className="mark-note__meta">
        <span>{note.device}</span>
        <span aria-hidden="true">·</span>
        <time dateTime={note.capturedAt}>{formatMoment(note.capturedAt, today)}</time>
      </p>
      <NoteBody text={note.note ?? ''} className="mark-note__body" />
    </div>
  );
}

type ViewProps = {
  marks: readonly MarkedNote[];
  aspect: number;
  pen: Marking;
  picked: string | null;
  onPick: (marked: MarkedNote | null) => void;
  today: string;
};

/** The marks left on the photo in view, unless they were hidden, with their pins. */
function ViewMarks({ marks, aspect, pen, picked, onPick, today }: ViewProps) {
  const focusHere = marks.some((marked) => marked.note.id === pen.focus);
  const lookOf = (marked: MarkedNote): MarkLook => {
    if (marked.note.id === pen.fresh) return 'fresh';
    if (!focusHere) return 'rest';
    return marked.note.id === pen.focus ? 'focus' : 'dim';
  };
  const shown = pen.shown ? marks : [];
  const open = shown.find((marked) => marked.note.id === picked);
  return (
    <MarkLayer
      marks={shown}
      aspect={aspect}
      fit="contain"
      pins={(marked) => onPick(marked.note.id === picked ? null : marked)}
      picked={picked}
      lookOf={lookOf}
    >
      {open ? <PinNote marked={open} today={today} /> : null}
    </MarkLayer>
  );
}

type DrawProps = { marks: readonly MarkedNote[]; aspect: number; pen: Marking; next: number };

/** The brush in hand: the marks left step back under the strokes being drawn and their pin. */
function DrawMarks({ marks, aspect, pen, next }: DrawProps) {
  return (
    <MarkLayer
      marks={marks}
      aspect={aspect}
      fit="contain"
      pins="mute"
      lookOf={() => 'dim'}
      live={<MarkStrokes strokes={pen.brush.strokes} ink={pen.ink} aspect={aspect} look="live" />}
    >
      <LivePin strokes={pen.brush.strokes} ink={pen.ink} number={next} />
      <div aria-hidden="true" className="mark-surface" data-ink={pen.ink} {...pen.brush.surface} />
    </MarkLayer>
  );
}

type StageMarksProps = ViewProps & {
  /** The number the mark being drawn will take. */
  next: number;
};

/** The marks over the photo in view, to see them or to draw a new one. */
export function StageMarks({ next, ...view }: StageMarksProps) {
  if (view.pen.marking) {
    return <DrawMarks marks={view.marks} aspect={view.aspect} pen={view.pen} next={next} />;
  }
  return <ViewMarks {...view} />;
}

/** The inks, each a disc of its colour; a ring slides to the one in hand. */
function Inks({ ink, onInk }: { ink: MarkInk; onInk: (ink: MarkInk) => void }) {
  return (
    <fieldset className="inks" style={{ '--at': MARK_INKS.indexOf(ink) } as CSSProperties}>
      <legend className="sr-only">Tinta</legend>
      <span aria-hidden="true" className="inks__lens" />
      {MARK_INKS.map((each) => (
        <label key={each} className="inks__ink" data-ink={each} title={inkLabel[each]}>
          <input
            type="radio"
            name="markInk"
            value={each}
            checked={each === ink}
            onChange={() => onInk(each)}
            className="sr-only"
          />
          <span className="sr-only">{inkLabel[each]}</span>
        </label>
      ))}
    </fieldset>
  );
}

type MarkingPanelProps = {
  issue: Issue;
  photo: IssuePhoto;
  /** The photo's width over its height, once it has loaded. */
  aspect: number | null;
  pen: Marking;
  /** The number the mark will take. */
  next: number;
  change: ReportAction;
};

/**
 * The column beside the photo while the brush is in hand: the ink, undo, what the mark points at,
 * written in blocks like any note, and saving it (⌘/Ctrl + Enter too) once there is a stroke and
 * something written. It is sent as a note of the incidencia, stamped like every record.
 */
export function MarkingPanel({ issue, photo, aspect, pen, next, change }: MarkingPanelProps) {
  const [blocks, setBlocks] = useState<NoteBlock[]>(() => [blankBlock()]);
  const form = useRecordForm({
    action: change,
    idName: 'eventId',
    live: false,
    onSaved: (saved) => pen.saved(saved.record),
  });
  const note = writeNote(blocks);
  const drawn = pen.brush.strokes.length > 0;
  const ready = drawn && aspect !== null && note !== '' && note.length <= ISSUE_NOTE_MAX;
  return (
    <form
      action={form.submit}
      onKeyDown={submitOnShortcut(ready && !form.pending)}
      aria-label={`Señalar en ${photo.name}`}
      className="inspector__info marking"
      data-open=""
    >
      <input type="hidden" name="issueId" value={issue.id} />
      <input type="hidden" name="change" value="note" />
      <input type="hidden" name="note" value={note} />
      <input type="hidden" name="markPhoto" value={photo.id} />
      <input type="hidden" name="markAspect" value={aspect ?? ''} />
      <input type="hidden" name="markStrokes" value={writeStrokes(pen.brush.strokes)} />
      <p className="marking__title">
        <Icon name="brush" size={16} play />
        Señalar
        <span className="marking__photo">{photo.name}</span>
      </p>
      <div className="marking__tools">
        <Inks ink={pen.ink} onInk={pen.setInk} />
        <button type="button" onClick={pen.brush.undo} disabled={!drawn} className="marking__undo">
          <Icon name="undo" size={16} />
          Deshacer
        </button>
      </div>
      <div className="field marking__note">
        <span aria-hidden="true" className="mark-pin numeric" data-ink={pen.ink} data-look="chip">
          {next}
        </span>
        <NoteEditor
          blocks={blocks}
          onChange={setBlocks}
          label="Qué señalas"
          placeholder="Qué señalas: la grieta, hasta dónde llega, qué falta"
        />
      </div>
      <Requirements
        label="Para guardar"
        items={[
          { label: 'Un trazo en la foto', done: drawn },
          { label: 'Qué señalas', done: note !== '' },
        ]}
      />
      {form.state.status === 'error' ? <FormError>{form.state.message}</FormError> : null}
      <div className="marking__foot">
        <Button size="sm" variant="ghost" disabled={form.pending} onClick={pen.stop}>
          Cancelar
        </Button>
        <ArmButton
          label="Guardar nota"
          ready={ready}
          pending={form.pending}
          shortcut={`${modifierKey()} ↵`}
        />
      </div>
    </form>
  );
}
