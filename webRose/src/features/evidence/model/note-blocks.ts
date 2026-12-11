/**
 * A note left on an incidencia, written in blocks as in Notion (DEC-034): text, a heading, a
 * bulleted or numbered list, a quote. It is stored as plain text, a block a line, each kind said by
 * the Markdown mark that starts it (`# `, `- `, `1. `, `> `), so it reads the same anywhere; a text
 * block that would start like a mark is kept with a `\` before it.
 */

export type BlockKind = 'text' | 'heading' | 'bullet' | 'number' | 'quote';

export type NoteBlock = { id: string; kind: BlockKind; text: string };

/** A kind of block as the `/` menu offers it: its name, the mark that makes it, words it answers to. */
export type BlockOption = {
  kind: BlockKind;
  label: string;
  mark: string;
  words: readonly string[];
};

export const BLOCK_OPTIONS: readonly BlockOption[] = [
  { kind: 'text', label: 'Texto', mark: '', words: ['texto', 'parrafo', 'normal'] },
  { kind: 'heading', label: 'Título', mark: '#', words: ['titulo', 'encabezado', 'seccion'] },
  { kind: 'bullet', label: 'Lista', mark: '-', words: ['lista', 'vinetas', 'puntos'] },
  { kind: 'number', label: 'Lista numerada', mark: '1.', words: ['numerada', 'numeros', 'pasos'] },
  { kind: 'quote', label: 'Cita', mark: '>', words: ['cita', 'dijo', 'textual'] },
];

let made = 0;

/** A block's id, for the editor's keys and focus; it is not stored. */
function blockId(): string {
  made += 1;
  return `b${made}`;
}

export function blankBlock(kind: BlockKind = 'text', text = ''): NoteBlock {
  return { id: blockId(), kind, text };
}

/** The mark a line starts with and the kind it makes; `* ` is a bullet too. */
const LINE_MARK = /^(#|-|\*|\d{1,3}\.|>) /;

function kindOfMark(mark: string): BlockKind {
  if (mark === '#') return 'heading';
  if (mark === '>') return 'quote';
  return mark === '-' || mark === '*' ? 'bullet' : 'number';
}

/** A line of a stored note as a block. */
function blockOfLine(line: string): NoteBlock {
  if (line.startsWith('\\')) return blankBlock('text', line.slice(1));
  const mark = LINE_MARK.exec(line);
  return mark
    ? blankBlock(kindOfMark(mark[1] ?? ''), line.slice(mark[0].length))
    : blankBlock('text', line);
}

/** A stored note as its blocks; text with no marks is one text block a line. */
export function readNote(text: string): NoteBlock[] {
  return text.split(/\r?\n/).map(blockOfLine);
}

/** The place of a numbered block in its list: 1 for the first of a run. */
export function numberAt(blocks: readonly Pick<NoteBlock, 'kind'>[], index: number): number {
  let start = index;
  while (start > 0 && blocks[start - 1]?.kind === 'number') start -= 1;
  return index - start + 1;
}

function lineOf(block: NoteBlock, number: number): string {
  if (block.kind === 'heading') return `# ${block.text}`;
  if (block.kind === 'bullet') return `- ${block.text}`;
  if (block.kind === 'number') return `${number}. ${block.text}`;
  if (block.kind === 'quote') return `> ${block.text}`;
  return LINE_MARK.test(block.text) || block.text.startsWith('\\') ? `\\${block.text}` : block.text;
}

/** The note as it is stored: its blocks a line each, without the empty ones at its ends. */
export function writeNote(blocks: readonly NoteBlock[]): string {
  const filled = blocks.map((block) => block.text.trim() !== '');
  const first = filled.indexOf(true);
  if (first < 0) return '';
  const kept = blocks.slice(first, filled.lastIndexOf(true) + 1);
  return kept.map((block, index) => lineOf(block, numberAt(kept, index))).join('\n');
}

/** Lists of a note, for showing it: each run of bullets or numbers together, any other block alone. */
export type BlockGroup = { kind: BlockKind; blocks: NoteBlock[] };

export function groupBlocks(blocks: readonly NoteBlock[]): BlockGroup[] {
  const groups: BlockGroup[] = [];
  for (const block of blocks) {
    const last = groups.at(-1);
    const list = block.kind === 'bullet' || block.kind === 'number';
    if (list && last?.kind === block.kind) last.blocks.push(block);
    else groups.push({ kind: block.kind, blocks: [block] });
  }
  return groups;
}

function plain(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** The kinds of block a `/` and what follows it ask for: by name, by word or by mark. */
export function blockMatches(query: string): BlockOption[] {
  const wanted = plain(query.trim());
  if (wanted === '') return [...BLOCK_OPTIONS];
  return BLOCK_OPTIONS.filter(
    (option) =>
      plain(option.label).includes(wanted) ||
      option.words.some((word) => word.startsWith(wanted)) ||
      (option.mark !== '' && option.mark === wanted),
  );
}

/**
 * What follows a `/` typed at `start`, while it still asks for a block: the `/` is there, the
 * caret after it, and nothing typed since is a space; `null` once it is not.
 */
export function slashQuery(text: string, start: number, caret: number): string | null {
  if (text[start] !== '/' || caret <= start) return null;
  const query = text.slice(start + 1, caret);
  return /\s/.test(query) ? null : query;
}

/** Whether a `/` just typed at `at` opens the menu: at the start of the block or after a space. */
export function opensMenu(text: string, at: number): boolean {
  return text[at] === '/' && (at === 0 || /\s/.test(text[at - 1] ?? ''));
}

/** Where the caret goes after an edit, if it moves to another block or place. */
export type Focus = { id: string; caret: number } | null;

export type NoteEdit =
  | { type: 'type'; id: string; text: string; caret: number }
  | { type: 'split'; id: string; caret: number }
  | { type: 'merge'; id: string }
  | { type: 'kind'; id: string; kind: BlockKind; cut: { from: number; to: number } | null }
  | { type: 'paste'; id: string; caret: number; text: string };

type Edited = { blocks: NoteBlock[]; focus: Focus };

/** The mark a text block starts with as it is typed, which turns it into that kind. */
const TYPED_MARK = /^(#|-|\*|1\.|>) /;

function replace(blocks: readonly NoteBlock[], index: number, ...put: NoteBlock[]): NoteBlock[] {
  return [...blocks.slice(0, index), ...put, ...blocks.slice(index + 1)];
}

/** Typing; a mark typed at the start of a text block (`# `, `- `, `1. `, `> `) makes it that kind. */
function typed(blocks: readonly NoteBlock[], index: number, text: string, caret: number): Edited {
  const block = blocks[index]!;
  const line = text.replace(/\r?\n/g, ' ');
  const mark = block.kind === 'text' ? TYPED_MARK.exec(line) : null;
  if (!mark) return { blocks: replace(blocks, index, { ...block, text: line }), focus: null };
  const kind = kindOfMark(mark[1] ?? '');
  const rest = line.slice(mark[0].length);
  return {
    blocks: replace(blocks, index, { ...block, kind, text: rest }),
    focus: { id: block.id, caret: Math.max(0, caret - mark[0].length) },
  };
}

/** The kind the block after a split takes: a list goes on, anything else is text. */
function nextKind(kind: BlockKind): BlockKind {
  return kind === 'bullet' || kind === 'number' ? kind : 'text';
}

/** Enter: an empty list item or quote turns to text; otherwise the block splits at the caret. */
function split(blocks: readonly NoteBlock[], index: number, caret: number): Edited {
  const block = blocks[index]!;
  if (block.text === '' && block.kind !== 'text') {
    return {
      blocks: replace(blocks, index, { ...block, kind: 'text' }),
      focus: { id: block.id, caret: 0 },
    };
  }
  const after = blankBlock(nextKind(block.kind), block.text.slice(caret));
  return {
    blocks: replace(blocks, index, { ...block, text: block.text.slice(0, caret) }, after),
    focus: { id: after.id, caret: 0 },
  };
}

/** Backspace at the start: a marked block turns to text; text joins the block before it. */
function merge(blocks: readonly NoteBlock[], index: number): Edited {
  const block = blocks[index]!;
  if (block.kind !== 'text') {
    return {
      blocks: replace(blocks, index, { ...block, kind: 'text' }),
      focus: { id: block.id, caret: 0 },
    };
  }
  const before = blocks[index - 1];
  if (!before) return { blocks: [...blocks], focus: null };
  const joined = { ...before, text: before.text + block.text };
  return {
    blocks: [...blocks.slice(0, index - 1), joined, ...blocks.slice(index + 1)],
    focus: { id: before.id, caret: before.text.length },
  };
}

/** A kind picked in the `/` menu, the `/` and what was typed after it taken out. */
function rekind(
  blocks: readonly NoteBlock[],
  index: number,
  kind: BlockKind,
  cut: { from: number; to: number } | null,
): Edited {
  const block = blocks[index]!;
  const text = cut ? block.text.slice(0, cut.from) + block.text.slice(cut.to) : block.text;
  return {
    blocks: replace(blocks, index, { ...block, kind, text }),
    focus: { id: block.id, caret: cut ? cut.from : text.length },
  };
}

/** Several lines pasted: the first joins the block at the caret, each other one a block of its own. */
function pasted(blocks: readonly NoteBlock[], index: number, caret: number, text: string): Edited {
  const block = blocks[index]!;
  const [first = '', ...others] = text.split(/\r?\n/);
  const tail = block.text.slice(caret);
  const head = { ...block, text: block.text.slice(0, caret) + first };
  const rest = others.map(blockOfLine);
  const last = rest.pop();
  if (!last)
    return { blocks: replace(blocks, index, { ...head, text: head.text + tail }), focus: null };
  const end = { ...last, text: last.text + tail };
  return {
    blocks: replace(blocks, index, head, ...rest, end),
    focus: { id: end.id, caret: last.text.length },
  };
}

/** An edit made in the editor, applied: the blocks it leaves and where the caret goes. */
export function editNote(blocks: readonly NoteBlock[], edit: NoteEdit): Edited {
  const index = blocks.findIndex((block) => block.id === edit.id);
  if (index < 0) return { blocks: [...blocks], focus: null };
  switch (edit.type) {
    case 'type':
      return typed(blocks, index, edit.text, edit.caret);
    case 'split':
      return split(blocks, index, edit.caret);
    case 'merge':
      return merge(blocks, index);
    case 'kind':
      return rekind(blocks, index, edit.kind, edit.cut);
    case 'paste':
      return pasted(blocks, index, edit.caret, edit.text);
  }
}

/** What a key does in a block: moves through the `/` menu while it is open, else edits or moves. */
export type KeyIntent =
  | 'menu-next'
  | 'menu-previous'
  | 'menu-pick'
  | 'menu-close'
  | 'submit'
  | 'split'
  | 'merge'
  | 'up'
  | 'down'
  | null;

export type KeyPress = { key: string; mod: boolean; composing: boolean };
export type Caret = { at: number; collapsed: boolean; length: number };

const MENU_KEYS: Record<string, KeyIntent> = {
  ArrowDown: 'menu-next',
  ArrowUp: 'menu-previous',
  Enter: 'menu-pick',
  Tab: 'menu-pick',
  Escape: 'menu-close',
};

function editIntent(key: string, caret: Caret): KeyIntent {
  if (key === 'Enter') return 'split';
  if (!caret.collapsed) return null;
  if (key === 'Backspace' && caret.at === 0) return 'merge';
  if (key === 'ArrowUp' && caret.at === 0) return 'up';
  if (key === 'ArrowDown' && caret.at === caret.length) return 'down';
  return null;
}

export function keyIntent(press: KeyPress, caret: Caret, menu: boolean): KeyIntent {
  if (press.composing) return null;
  if (press.key === 'Enter' && press.mod) return 'submit';
  if (menu && press.key in MENU_KEYS) return MENU_KEYS[press.key] ?? null;
  return editIntent(press.key, caret);
}
