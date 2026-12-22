'use client';

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type Ref,
} from 'react';
import { Icon } from '@/shared/ui/icon';

/**
 * Duspine's own select: a field box that opens a list with its own search, for a choice among
 * many, such as the program activity an incidencia touches (DESIGN.md 4.3, 4.5). The search
 * ignores case and accents and marks what it matched; the list keeps its groups and a lens slides
 * to the option in hand. Keys: arrows move, Enter picks, Escape closes; typing on the closed field
 * opens it searching that letter.
 */

export type SearchOption = {
  value: string;
  label: string;
  /** The heading it is listed under: a group's options stay together, groups in their order. */
  group: string;
  /** Said after its label, such as the program an activity belongs to. */
  note?: string;
  /** A critical one carries a Racing dot before its label. */
  critical?: boolean;
};

type Range = readonly [start: number, end: number];

/** `text` folded as the search compares it (lower case, no accents) and where each unit came from. */
function folded(text: string): { text: string; from: number[] } {
  let out = '';
  const from: number[] = [];
  let index = 0;
  for (const char of text) {
    const base = char.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    for (let unit = 0; unit < base.length; unit += 1) from.push(index);
    out += base;
    index += char.length;
  }
  from.push(index);
  return { text: out, from };
}

function merge(ranges: Range[]): Range[] {
  const sorted = [...ranges].sort((a, b) => a[0] - b[0]);
  const merged: Range[] = [];
  for (const range of sorted) {
    const last = merged.at(-1);
    if (last && range[0] <= last[1])
      merged[merged.length - 1] = [last[0], Math.max(last[1], range[1])];
    else merged.push(range);
  }
  return merged;
}

/** Where in `text` each word of `query` first appears, in order; `null` if any is missing. */
export function matchRanges(text: string, query: string): Range[] | null {
  const words = folded(query).text.split(/\s+/).filter(Boolean);
  const fold = folded(text);
  const ranges: Range[] = [];
  for (const word of words) {
    const at = fold.text.indexOf(word);
    if (at < 0) return null;
    ranges.push([fold.from[at] ?? 0, fold.from[at + word.length] ?? text.length]);
  }
  return merge(ranges);
}

type Listed = { option: SearchOption; ranges: Range[]; index: number };
type Group = { name: string; items: Listed[] };

/**
 * The options a search keeps, in their groups, each with what it matched in its label and its
 * place in the order the keyboard walks. A word found only in the note keeps the option, unmarked.
 */
export function arrange(options: readonly SearchOption[], query: string): Group[] {
  const groups = new Map<string, Omit<Listed, 'index'>[]>();
  for (const option of options) {
    const inLabel = matchRanges(option.label, query);
    const ranges = inLabel ?? (matchRanges(`${option.label} ${option.note ?? ''}`, query) && []);
    if (!ranges) continue;
    groups.set(option.group, [...(groups.get(option.group) ?? []), { option, ranges }]);
  }
  let index = 0;
  return [...groups].map(([name, items]) => ({
    name,
    items: items.map((item) => ({ ...item, index: index++ })),
  }));
}

function Marked({ text, ranges }: { text: string; ranges: readonly Range[] }) {
  const parts = ranges.flatMap(([start, end], at) => [
    text.slice(ranges[at - 1]?.[1] ?? 0, start),
    <mark key={start}>{text.slice(start, end)}</mark>,
  ]);
  return (
    <>
      {parts}
      {text.slice(ranges.at(-1)?.[1] ?? 0)}
    </>
  );
}

type ListState = { open: boolean; query: string; active: number; place: 'below' | 'above' };

const CLOSED: ListState = { open: false, query: '', active: 0, place: 'below' };
/** Below this many pixels under the field, the list opens above it if there is more room there. */
const ROOM = 300;

function flat(groups: readonly Group[]): SearchOption[] {
  return groups.flatMap((group) => group.items.map((item) => item.option));
}

function useSearchList(options: readonly SearchOption[], value: string | null) {
  const [state, setState] = useState(CLOSED);
  const groups = state.open ? arrange(options, state.query) : [];
  const ordered = flat(groups);
  const close = useCallback(() => setState(CLOSED), []);
  const open = (box: DOMRect | undefined, query = '') => {
    const below = box ? window.innerHeight - box.bottom : Infinity;
    const above = box ? box.top : 0;
    const picked = flat(arrange(options, query)).findIndex((option) => option.value === value);
    setState({
      open: true,
      query,
      active: Math.max(0, picked),
      place: below < ROOM && above > below ? 'above' : 'below',
    });
  };
  const move = (step: number) =>
    setState((now) => {
      const count = ordered.length;
      return count === 0 ? now : { ...now, active: (now.active + step + count) % count };
    });
  return {
    state,
    groups,
    ordered,
    open,
    close,
    move,
    search: (query: string) => setState((now) => ({ ...now, query, active: 0 })),
    point: (active: number) =>
      setState((now) => (now.active === active ? now : { ...now, active })),
  };
}

type OptionRowProps = {
  item: Listed;
  id: string;
  selected: boolean;
  active: boolean;
  onPoint: () => void;
  onPick: () => void;
};

function OptionRow({ item, id, selected, active, onPoint, onPick }: OptionRowProps) {
  const { option, ranges, index } = item;
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      aria-labelledby={`${id}-label`}
      aria-describedby={option.note ? `${id}-note` : undefined}
      data-active={active ? '' : undefined}
      onPointerMove={onPoint}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPick}
      className="search-select__option"
      style={{ '--i': Math.min(index, 12) } as CSSProperties}
    >
      <svg viewBox="0 0 12 12" aria-hidden="true" className="search-select__check">
        <path d="m2.5 6.25 2.25 2.25 4.75-4.75" pathLength={1} />
      </svg>
      {option.critical ? <span aria-hidden="true" className="crit-dot" /> : null}
      <span id={`${id}-label`} className="search-select__label">
        <Marked text={option.label} ranges={ranges} />
      </span>
      {option.note ? (
        <span id={`${id}-note`} className="search-select__note">
          {option.note}
        </span>
      ) : null}
    </div>
  );
}

/** Slides the lens under the option in hand and keeps that option in view. */
function useLens(activeId: string | undefined) {
  const lens = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const shown = lens.current;
    const option = activeId ? document.getElementById(activeId) : null;
    if (!shown) return;
    shown.toggleAttribute('data-on', option !== null);
    if (!option) return;
    shown.style.setProperty('--lens-y', `${option.offsetTop}px`);
    shown.style.setProperty('--lens-h', `${option.offsetHeight}px`);
    if (typeof option.scrollIntoView === 'function') option.scrollIntoView({ block: 'nearest' });
  }, [activeId]);
  return lens;
}

type SearchList = ReturnType<typeof useSearchList>;

type SelectFieldProps = {
  id: string;
  label: string;
  placeholder: string;
  selected: SearchOption | null;
  open: boolean;
  triggerRef: Ref<HTMLButtonElement>;
  clearLabel: string;
  onToggle: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  onClear: () => void;
};

/** The closed select: a field box with its label inside, what is picked, and a way to let it go. */
function SelectField({
  id,
  label,
  placeholder,
  selected,
  open,
  triggerRef,
  clearLabel,
  onToggle,
  onKeyDown,
  onClear,
}: SelectFieldProps) {
  return (
    <div className="field search-select__field">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={onToggle}
        onKeyDown={onKeyDown}
        className="search-select__trigger"
      >
        <span id={`${id}-label`} className="field__label">
          {label}
        </span>
        <span
          id={`${id}-value`}
          key={selected?.value ?? ''}
          className="search-select__value odometer"
        >
          {selected?.critical ? <span aria-hidden="true" className="crit-dot" /> : null}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <Icon name="chevron-down" size={16} className="search-select__chevron" />
      </button>
      {selected ? (
        <button
          type="button"
          aria-label={clearLabel}
          onClick={onClear}
          className="search-select__clear"
        >
          <Icon name="x" size={14} />
        </button>
      ) : null}
    </div>
  );
}

type SelectPopupProps = {
  id: string;
  label: string;
  searchLabel: string;
  list: SearchList;
  value: string | null;
  inputRef: Ref<HTMLInputElement>;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onPick: (option: SearchOption) => void;
};

const optionIdOf = (id: string, index: number) => `${id}-option-${index}`;

/** The open select: its search over the options in their groups, the lens on the one in hand. */
function SelectPopup({
  id,
  label,
  searchLabel,
  list,
  value,
  inputRef,
  onKeyDown,
  onPick,
}: SelectPopupProps) {
  const { state, groups, ordered } = list;
  const activeId = ordered[state.active] ? optionIdOf(id, state.active) : undefined;
  const lens = useLens(activeId);
  return (
    <div className="search-select__pop" data-place={state.place}>
      <div className="search-select__search">
        <Icon name="search" size={15} />
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded="true"
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          aria-label={searchLabel}
          placeholder={`${searchLabel}…`}
          autoComplete="off"
          spellCheck={false}
          value={state.query}
          onChange={(event) => list.search(event.target.value)}
          onKeyDown={onKeyDown}
        />
      </div>
      <div id={`${id}-list`} role="listbox" aria-label={label} className="search-select__list">
        <span ref={lens} aria-hidden="true" className="search-select__lens" />
        {groups.map((group, at) => (
          <div key={group.name} role="group" aria-labelledby={`${id}-group-${at}`}>
            <div id={`${id}-group-${at}`} className="search-select__group">
              {group.name}
            </div>
            {group.items.map((item) => (
              <OptionRow
                key={item.option.value}
                item={item}
                id={optionIdOf(id, item.index)}
                selected={item.option.value === value}
                active={item.index === state.active}
                onPoint={() => list.point(item.index)}
                onPick={() => onPick(item.option)}
              />
            ))}
          </div>
        ))}
      </div>
      {ordered.length === 0 ? (
        <p role="status" className="search-select__empty">
          Nada coincide con «{state.query.trim()}»
        </p>
      ) : null}
    </div>
  );
}

type SelectKeys = {
  list: SearchList;
  openHere: (query?: string) => void;
  closeBack: () => void;
  pick: (option: SearchOption) => void;
};

/**
 * The keys: on the closed field, arrows open it and a letter opens it searching that letter; in the
 * search, arrows walk the list round, Enter picks, Escape closes back on the field, Tab moves on.
 */
function useSelectKeys({ list, openHere, closeBack, pick }: SelectKeys) {
  const onTriggerKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const plain = !event.metaKey && !event.ctrlKey && !event.altKey;
    const typed = event.key.length === 1 && event.key !== ' ' && plain;
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && !typed) return;
    event.preventDefault();
    openHere(typed ? event.key : '');
  };
  const onSearchKey = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key] ?? 0;
    if (step !== 0) {
      event.preventDefault();
      list.move(step);
    } else if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      const option = list.ordered[list.state.active];
      if (option) pick(option);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeBack();
    } else if (event.key === 'Tab') {
      list.close();
    }
  };
  return { onTriggerKey, onSearchKey };
}

type SearchSelectProps = {
  label: string;
  /** What the field says while nothing is picked. */
  placeholder: string;
  options: readonly SearchOption[];
  value: string | null;
  onChange: (value: string | null) => void;
  /** The search box's name and hint: `Buscar actividad`. */
  searchLabel: string;
  /** The name of the button that lets the choice go: `Quitar actividad`. */
  clearLabel: string;
};

export function SearchSelect({
  label,
  placeholder,
  options,
  value,
  onChange,
  searchLabel,
  clearLabel,
}: SearchSelectProps) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useSearchList(options, value);
  const { open } = list.state;
  const { close } = list;
  const selected = options.find((option) => option.value === value) ?? null;

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open, close]);

  const openHere = (query?: string) => list.open(root.current?.getBoundingClientRect(), query);
  const closeBack = () => {
    close();
    trigger.current?.focus();
  };
  const pick = (option: SearchOption) => {
    onChange(option.value);
    closeBack();
  };
  const keys = useSelectKeys({ list, openHere, closeBack, pick });

  return (
    <div
      ref={root}
      className="search-select"
      data-open={open ? '' : undefined}
      data-picked={selected ? '' : undefined}
    >
      <SelectField
        id={id}
        label={label}
        placeholder={placeholder}
        selected={selected}
        open={open}
        triggerRef={trigger}
        clearLabel={clearLabel}
        onToggle={() => (open ? close() : openHere())}
        onKeyDown={keys.onTriggerKey}
        onClear={() => {
          onChange(null);
          trigger.current?.focus();
        }}
      />
      {open ? (
        <SelectPopup
          id={id}
          label={label}
          searchLabel={searchLabel}
          list={list}
          value={value}
          inputRef={input}
          onKeyDown={keys.onSearchKey}
          onPick={pick}
        />
      ) : null}
    </div>
  );
}
