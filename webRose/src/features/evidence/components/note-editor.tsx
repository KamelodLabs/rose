'use client';

import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  blockMatches,
  editNote,
  keyIntent,
  numberAt,
  opensMenu,
  slashQuery,
  type BlockKind,
  type BlockOption,
  type Focus,
  type KeyIntent,
  type NoteBlock,
  type NoteEdit,
} from '../model/note-blocks';

/**
 * A note written in blocks, as in Notion (DEC-034): each line a block that is text, a heading, a
 * list item or a quote. A `/` at the start of a line or after a space opens the kinds of block,
 * which drop open one after another under a lens that follows the keys; a Markdown mark typed at the
 * start (`# `, `- `, `1. `, `> `) turns the block into its kind; Enter makes the next block, a list
 * going on; Backspace at the start undoes the kind, then joins the line before; ⌘/Ctrl + Enter is
 * left to the note's form. Each block grows with what is written.
 */

/** What an empty block says, by its kind, while the caret is in it. */
const PLACEHOLDER: Record<BlockKind, string> = {
  text: 'Escribe, o / para dar formato',
  heading: 'Título',
  bullet: 'Elemento de la lista',
  number: 'Paso',
  quote: 'Lo que se dijo',
};

/** How each kind looks in the menu, in a few strokes of type. */
const SAMPLE: Record<BlockKind, string> = {
  text: 'Aa',
  heading: 'T',
  bullet: '•',
  number: '1.',
  quote: '“',
};

/**
 * The `/` menu open on a block: where its `/` is, what was typed after it, the option in hand and
 * whether it opens `up`, for want of room under the line.
 */
type Menu = { id: string; start: number; query: string; active: number; up: boolean };

/** The room the menu takes under its line, all its kinds showing. */
const MENU_ROOM = 232;

/** Whether the menu has to open over the line: no room under it, and more over it. */
function opensUp(field: HTMLTextAreaElement | undefined): boolean {
  if (!field) return false;
  const { top, bottom } = field.getBoundingClientRect();
  const below = window.innerHeight - bottom;
  return below < MENU_ROOM && top > below;
}

type OpenMenu = { id: string; options: BlockOption[]; active: number; up: boolean };

type BlockMenuProps = OpenMenu & {
  onPick: (option: BlockOption) => void;
  onPoint: (index: number) => void;
};

/**
 * The kinds of block a `/` offers, dropping open under the line (or over it, near the bottom of
 * the screen), a lens on the one in hand.
 */
function BlockMenu({ id, options, active, up, onPick, onPoint }: BlockMenuProps) {
  return (
    <div
      id={id}
      role="listbox"
      aria-label="Tipo de bloque"
      data-up={up ? '' : undefined}
      className="block-menu"
      style={{ '--at': active } as CSSProperties}
    >
      <span aria-hidden="true" className="block-menu__lens" />
      {options.map((option, index) => (
        <div
          key={option.kind}
          id={`${id}-${option.kind}`}
          role="option"
          aria-selected={index === active}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPick(option)}
          onPointerMove={() => onPoint(index)}
          className="block-menu__option"
          style={{ '--i': index } as CSSProperties}
        >
          <span aria-hidden="true" className="block-menu__sample" data-kind={option.kind}>
            {SAMPLE[option.kind]}
          </span>
          <span className="block-menu__label">{option.label}</span>
          {option.mark ? (
            <kbd aria-hidden="true" className="block-menu__mark">
              {option.mark}
            </kbd>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** The placeholder of a block: the note's own while it is empty, else its kind's while it is empty. */
function placeholderOf(block: NoteBlock, focused: boolean, lone: boolean, empty: string) {
  if (block.text !== '') return undefined;
  if (lone && !focused && block.kind === 'text') return empty;
  return focused || block.kind !== 'text' ? PLACEHOLDER[block.kind] : undefined;
}

type BlockRowProps = {
  block: NoteBlock;
  /** Its number, for a numbered block. */
  number: number;
  label: string;
  placeholder: string | undefined;
  /** The `/` menu, when it is open on this block. */
  menu: OpenMenu | null;
  field: (element: HTMLTextAreaElement | null) => void;
  onType: (text: string, caret: number) => void;
  onKey: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => void;
  onFocus: (focused: boolean) => void;
  onPick: (option: BlockOption) => void;
  onPoint: (index: number) => void;
};

/** A block of the note: its mark (a bullet, its number, a quote's rule), its line and its menu. */
function BlockRow({ block, number, label, placeholder, menu, field, ...on }: BlockRowProps) {
  const active = menu?.options[menu.active];
  return (
    <div className="note-block" data-kind={block.kind}>
      <span aria-hidden="true" className="note-block__mark numeric">
        {block.kind === 'number' ? `${number}.` : null}
      </span>
      <textarea
        ref={field}
        rows={1}
        value={block.text}
        aria-label={label}
        aria-controls={menu?.id}
        aria-activedescendant={menu && active ? `${menu.id}-${active.kind}` : undefined}
        placeholder={placeholder}
        onChange={(event) => on.onType(event.target.value, event.target.selectionStart)}
        onKeyDown={on.onKey}
        onPaste={on.onPaste}
        onFocus={() => on.onFocus(true)}
        onBlur={() => on.onFocus(false)}
        className="note-block__input"
      />
      {menu ? <BlockMenu {...menu} onPick={on.onPick} onPoint={on.onPoint} /> : null}
    </div>
  );
}

type NoteEditorProps = {
  blocks: NoteBlock[];
  onChange: (blocks: NoteBlock[]) => void;
  /** The note's name for assistive technology: `Nota`. */
  label: string;
  /** What the note says while it is empty and out of focus. */
  placeholder: string;
};

/** What a key does that the editor answers itself: ⌘/Ctrl + Enter goes on to the note's form. */
type EditorIntent = Exclude<NonNullable<KeyIntent>, 'submit'>;

export function NoteEditor({ blocks, onChange, label, placeholder }: NoteEditorProps) {
  const menuId = useId();
  const fields = useRef(new Map<string, HTMLTextAreaElement>());
  const focusNext = useRef<Focus>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const options = menu ? blockMatches(menu.query) : [];

  // After an edit that moves the caret, to a new block or a joined one, put it there.
  useLayoutEffect(() => {
    const target = focusNext.current;
    if (!target) return;
    focusNext.current = null;
    const field = fields.current.get(target.id);
    field?.focus();
    field?.setSelectionRange(target.caret, target.caret);
  });

  const commit = (result: { blocks: NoteBlock[]; focus: Focus }) => {
    focusNext.current = result.focus;
    onChange(result.blocks);
  };
  const apply = (edit: NoteEdit) => commit(editNote(blocks, edit));
  const pick = (option: BlockOption | undefined) => {
    setMenu(null);
    if (!menu || !option) return;
    const cut = { from: menu.start, to: menu.start + 1 + menu.query.length };
    apply({ type: 'kind', id: menu.id, kind: option.kind, cut });
  };
  const type = (block: NoteBlock, text: string, caret: number) => {
    apply({ type: 'type', id: block.id, text, caret });
    if (text.length > block.text.length && opensMenu(text, caret - 1)) {
      const up = opensUp(fields.current.get(block.id));
      setMenu({ id: block.id, start: caret - 1, query: '', active: 0, up });
    } else if (menu?.id === block.id) {
      const query = slashQuery(text, menu.start, caret);
      setMenu(query === null ? null : { ...menu, query, active: 0 });
    }
  };
  const moveTo = (index: number, end: boolean) => {
    const block = blocks[index];
    const field = block ? fields.current.get(block.id) : undefined;
    if (!block || !field) return;
    const caret = end ? block.text.length : 0;
    field.focus();
    field.setSelectionRange(caret, caret);
  };
  const step = (by: number) =>
    setMenu((now) => {
      const count = Math.max(1, options.length);
      return now && { ...now, active: (now.active + by + count) % count };
    });
  const run = (intent: EditorIntent, block: NoteBlock, index: number, caret: number) => {
    const actions: Record<EditorIntent, () => void> = {
      'menu-next': () => step(1),
      'menu-previous': () => step(-1),
      'menu-pick': () => pick(options[menu?.active ?? 0]),
      'menu-close': () => setMenu(null),
      split: () => apply({ type: 'split', id: block.id, caret }),
      merge: () => apply({ type: 'merge', id: block.id }),
      up: () => moveTo(index - 1, true),
      down: () => moveTo(index + 1, false),
    };
    actions[intent]();
  };
  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>, block: NoteBlock, index: number) => {
    const field = event.currentTarget;
    const press = {
      key: event.key,
      mod: event.metaKey || event.ctrlKey,
      composing: event.nativeEvent.isComposing,
    };
    const caret = {
      at: field.selectionStart,
      collapsed: field.selectionStart === field.selectionEnd,
      length: field.value.length,
    };
    const intent = keyIntent(press, caret, menu?.id === block.id && options.length > 0);
    if (!intent || intent === 'submit') return;
    event.preventDefault();
    run(intent, block, index, field.selectionStart);
  };
  const paste = (event: ClipboardEvent<HTMLTextAreaElement>, block: NoteBlock) => {
    const pasted = event.clipboardData.getData('text/plain');
    if (!pasted.includes('\n')) return;
    event.preventDefault();
    const { selectionStart: from, selectionEnd: to } = event.currentTarget;
    const kept = block.text.slice(0, from) + block.text.slice(to);
    const cleared = blocks.map((each) => (each.id === block.id ? { ...each, text: kept } : each));
    commit(editNote(cleared, { type: 'paste', id: block.id, caret: from, text: pasted }));
  };

  return (
    <div className="note-editor">
      {blocks.map((block, index) => (
        <BlockRow
          key={block.id}
          block={block}
          number={numberAt(blocks, index)}
          label={index === 0 ? label : `${label}, línea ${index + 1}`}
          placeholder={placeholderOf(block, focused === block.id, blocks.length === 1, placeholder)}
          menu={
            menu?.id === block.id && options.length > 0
              ? { id: menuId, options, active: menu.active, up: menu.up }
              : null
          }
          field={(element) => {
            if (element) fields.current.set(block.id, element);
            else fields.current.delete(block.id);
          }}
          onType={(text, caret) => type(block, text, caret)}
          onKey={(event) => onKey(event, block, index)}
          onPaste={(event) => paste(event, block)}
          onFocus={(now) => {
            setFocused(now ? block.id : null);
            if (!now) setMenu(null);
          }}
          onPick={pick}
          onPoint={(at) => setMenu((now) => now && { ...now, active: at })}
        />
      ))}
    </div>
  );
}
