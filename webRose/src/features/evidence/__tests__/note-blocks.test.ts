import { describe, expect, it } from 'vitest';
import {
  blankBlock,
  blockMatches,
  editNote,
  groupBlocks,
  keyIntent,
  numberAt,
  opensMenu,
  readNote,
  slashQuery,
  writeNote,
  type NoteBlock,
} from '../model/note-blocks';

/** The kinds and texts of a note's blocks, without their ids. */
function shape(blocks: readonly NoteBlock[]) {
  return blocks.map(({ kind, text }) => `${kind}:${text}`);
}

describe('a note stored as text, a block a line', () => {
  it('reads each line by the Markdown mark that starts it', () => {
    expect(shape(readNote('# Pendientes\n- Cotizar\n* Avisar\n3. Medir\n> Mañana\nListo'))).toEqual(
      [
        'heading:Pendientes',
        'bullet:Cotizar',
        'bullet:Avisar',
        'number:Medir',
        'quote:Mañana',
        'text:Listo',
      ],
    );
  });

  it('writes the blocks back, numbering each list and leaving out the empty ends', () => {
    const blocks = [
      blankBlock('text', ''),
      blankBlock('heading', 'Pasos'),
      blankBlock('number', 'Apuntalar'),
      blankBlock('number', 'Resanar'),
      blankBlock('text', ''),
      blankBlock('quote', 'Lo pidió supervisión'),
      blankBlock('bullet', ''),
    ];
    expect(writeNote(blocks)).toBe('# Pasos\n1. Apuntalar\n2. Resanar\n\n> Lo pidió supervisión');
    expect(writeNote([blankBlock()])).toBe('');
  });

  it('keeps a text that starts like a mark as text', () => {
    const written = writeNote([blankBlock('text', '- 3 varillas'), blankBlock('text', '\\ruta')]);
    expect(written).toBe('\\- 3 varillas\n\\\\ruta');
    expect(shape(readNote(written))).toEqual(['text:- 3 varillas', 'text:\\ruta']);
  });

  it('groups runs of list items for showing them', () => {
    const groups = groupBlocks(readNote('- a\n- b\n1. c\nd\n- e'));
    expect(groups.map((group) => `${group.kind}×${group.blocks.length}`)).toEqual([
      'bullet×2',
      'number×1',
      'text×1',
      'bullet×1',
    ]);
  });

  it('numbers a numbered block by its place in its run', () => {
    const blocks = readNote('1. a\n2. b\nc\n1. d');
    expect([0, 1, 3].map((index) => numberAt(blocks, index))).toEqual([1, 2, 1]);
  });
});

describe('editing a note', () => {
  it('turns a text block into the kind of the mark typed at its start', () => {
    const [block] = [blankBlock()];
    const { blocks, focus } = editNote([block!], {
      type: 'type',
      id: block!.id,
      text: '- ',
      caret: 2,
    });
    expect(shape(blocks)).toEqual(['bullet:']);
    expect(focus).toEqual({ id: block!.id, caret: 0 });
    const typed = editNote(blocks, { type: 'type', id: block!.id, text: '# no', caret: 4 });
    expect(shape(typed.blocks)).toEqual(['bullet:# no']);
  });

  it('splits a block at the caret, a list going on, and ends a list on an empty item', () => {
    const start = [blankBlock('bullet', 'Cotizar acero')];
    const split = editNote(start, { type: 'split', id: start[0]!.id, caret: 7 });
    expect(shape(split.blocks)).toEqual(['bullet:Cotizar', 'bullet: acero']);
    expect(split.focus).toEqual({ id: split.blocks[1]!.id, caret: 0 });
    const empty = [blankBlock('bullet', '')];
    expect(shape(editNote(empty, { type: 'split', id: empty[0]!.id, caret: 0 }).blocks)).toEqual([
      'text:',
    ]);
    const heading = [blankBlock('heading', 'Pasos')];
    const after = editNote(heading, { type: 'split', id: heading[0]!.id, caret: 5 });
    expect(shape(after.blocks)).toEqual(['heading:Pasos', 'text:']);
  });

  it('undoes a kind with Backspace at the start, then joins the block before', () => {
    const blocks = [blankBlock('text', 'Revisar '), blankBlock('quote', 'mañana')];
    const unquoted = editNote(blocks, { type: 'merge', id: blocks[1]!.id });
    expect(shape(unquoted.blocks)).toEqual(['text:Revisar ', 'text:mañana']);
    const joined = editNote(unquoted.blocks, { type: 'merge', id: blocks[1]!.id });
    expect(shape(joined.blocks)).toEqual(['text:Revisar mañana']);
    expect(joined.focus).toEqual({ id: blocks[0]!.id, caret: 8 });
    expect(shape(editNote(joined.blocks, { type: 'merge', id: blocks[0]!.id }).blocks)).toEqual([
      'text:Revisar mañana',
    ]);
  });

  it('sets the kind picked in the menu, taking out the / and what followed it', () => {
    const blocks = [blankBlock('text', 'Ver /tit')];
    const { blocks: picked, focus } = editNote(blocks, {
      type: 'kind',
      id: blocks[0]!.id,
      kind: 'heading',
      cut: { from: 4, to: 8 },
    });
    expect(shape(picked)).toEqual(['heading:Ver ']);
    expect(focus).toEqual({ id: blocks[0]!.id, caret: 4 });
  });

  it('pastes several lines as blocks of their own', () => {
    const blocks = [blankBlock('text', 'Antes después')];
    const { blocks: pasted, focus } = editNote(blocks, {
      type: 'paste',
      id: blocks[0]!.id,
      caret: 6,
      text: 'uno\n- dos\n# tres ',
    });
    expect(shape(pasted)).toEqual(['text:Antes uno', 'bullet:dos', 'heading:tres después']);
    expect(focus).toEqual({ id: pasted[2]!.id, caret: 5 });
  });
});

describe('the / menu', () => {
  it('opens on a / at the start of a block or after a space', () => {
    expect(opensMenu('/', 0)).toBe(true);
    expect(opensMenu('ver /', 4)).toBe(true);
    expect(opensMenu('m2/', 2)).toBe(false);
  });

  it('follows what is typed after the / until a space', () => {
    expect(slashQuery('/tit', 0, 4)).toBe('tit');
    expect(slashQuery('/ti t', 0, 5)).toBeNull();
    expect(slashQuery('tit', 0, 3)).toBeNull();
  });

  it('finds the kinds by name, by word, without accents, or by their mark', () => {
    expect(blockMatches('').map((option) => option.kind)).toEqual([
      'text',
      'heading',
      'bullet',
      'number',
      'quote',
    ]);
    expect(blockMatches('titulo').map((option) => option.kind)).toEqual(['heading']);
    expect(blockMatches('lista').map((option) => option.kind)).toEqual(['bullet', 'number']);
    expect(blockMatches('>').map((option) => option.kind)).toEqual(['quote']);
    expect(blockMatches('zzz')).toEqual([]);
  });
});

describe('keys in a block', () => {
  const caret = (at: number, length = 10) => ({ at, collapsed: true, length });
  const press = (key: string, mod = false) => ({ key, mod, composing: false });

  it('moves through the menu while it is open', () => {
    expect(keyIntent(press('ArrowDown'), caret(3), true)).toBe('menu-next');
    expect(keyIntent(press('Enter'), caret(3), true)).toBe('menu-pick');
    expect(keyIntent(press('Escape'), caret(3), true)).toBe('menu-close');
  });

  it('splits, joins and moves between blocks, and leaves saving to ⌘/Ctrl + Enter', () => {
    expect(keyIntent(press('Enter', true), caret(3), false)).toBe('submit');
    expect(keyIntent(press('Enter'), caret(3), false)).toBe('split');
    expect(keyIntent(press('Backspace'), caret(0), false)).toBe('merge');
    expect(keyIntent(press('Backspace'), caret(2), false)).toBeNull();
    expect(keyIntent(press('ArrowUp'), caret(0), false)).toBe('up');
    expect(keyIntent(press('ArrowDown'), caret(10), false)).toBe('down');
    expect(keyIntent({ key: 'Enter', mod: false, composing: true }, caret(3), false)).toBeNull();
  });
});
