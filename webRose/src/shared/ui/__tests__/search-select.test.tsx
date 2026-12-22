import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { arrange, matchRanges, SearchSelect, type SearchOption } from '../search-select';

const options: SearchOption[] = [
  { value: 'losa', label: 'Colado de losa N3', group: 'En curso hoy', critical: true },
  { value: 'muros', label: 'Muros N2', group: 'En curso hoy', note: 'Programa general' },
  { value: 'cimientos', label: 'Cimentación', group: 'Programa general' },
  { value: 'acabados', label: 'Acabados', group: 'Programa general', note: 'Fachada' },
];

function Select({ onChange = vi.fn() }: { onChange?: (value: string | null) => void }) {
  const [value, setValue] = useState<string | null>(null);
  return (
    <SearchSelect
      label="Actividad del programa"
      placeholder="Elegir actividad"
      searchLabel="Buscar actividad"
      clearLabel="Quitar actividad"
      options={options}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

const trigger = () => screen.getByRole('button', { name: /^Actividad del programa/ });
const search = () => screen.getByRole('combobox', { name: 'Buscar actividad' });
const shown = () =>
  screen
    .queryAllByRole('option')
    .map((option) => option.querySelector('[id$="-label"]')?.textContent);

describe('matchRanges', () => {
  it('finds each word, ignoring case and accents, and merges what overlaps', () => {
    expect(matchRanges('Colado de losa N3', 'losa n3')).toEqual([
      [10, 14],
      [15, 17],
    ]);
    expect(matchRanges('Cimentación', 'CIMENTACION')).toEqual([[0, 11]]);
    expect(matchRanges('Colado de losa', 'los losa')).toEqual([[10, 14]]);
    expect(matchRanges('Muros N2', 'muros losa')).toBeNull();
    expect(matchRanges('Muros N2', '  ')).toEqual([]);
  });
});

describe('arrange', () => {
  it('keeps the groups in order and numbers the options as the keys walk them', () => {
    const groups = arrange(options, '');
    expect(groups.map((group) => group.name)).toEqual(['En curso hoy', 'Programa general']);
    expect(groups.flatMap((group) => group.items.map((item) => item.index))).toEqual([0, 1, 2, 3]);
  });

  it('keeps an option found only by its note, without marking it', () => {
    const [group] = arrange(options, 'fachada');
    expect(group?.items.map((item) => [item.option.value, item.ranges])).toEqual([
      ['acabados', []],
    ]);
  });
});

describe('SearchSelect', () => {
  it('opens its list with its search, and picks with a click', () => {
    const onChange = vi.fn();
    render(<Select onChange={onChange} />);
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(trigger());
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(search());
    const group = screen.getByRole('group', { name: 'En curso hoy' });
    fireEvent.click(
      within(group).getByRole('option', { name: 'Muros N2', description: 'Programa general' }),
    );
    expect(onChange).toHaveBeenCalledWith('muros');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger().textContent).toContain('Muros N2');
    expect(document.activeElement).toBe(trigger());
  });

  it('narrows the list as it is searched and marks what matched', () => {
    render(<Select />);
    fireEvent.click(trigger());
    fireEvent.change(search(), { target: { value: 'cimentacion' } });
    expect(shown()).toEqual(['Cimentación']);
    expect(screen.getByRole('option').querySelector('mark')?.textContent).toBe('Cimentación');
    fireEvent.change(search(), { target: { value: 'grúa' } });
    expect(shown()).toEqual([]);
    expect(screen.getByRole('status').textContent).toBe('Nada coincide con «grúa»');
  });

  it('walks the list with the arrows, round, and picks with Enter', () => {
    const onChange = vi.fn();
    render(<Select onChange={onChange} />);
    fireEvent.keyDown(trigger(), { key: 'ArrowDown' });
    const active = () =>
      document.getElementById(`${search().getAttribute('aria-activedescendant')}-label`);
    expect(active()?.textContent).toBe('Colado de losa N3');
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    fireEvent.keyDown(search(), { key: 'ArrowDown' });
    expect(active()?.textContent).toBe('Cimentación');
    fireEvent.keyDown(search(), { key: 'ArrowUp' });
    fireEvent.keyDown(search(), { key: 'ArrowUp' });
    fireEvent.keyDown(search(), { key: 'ArrowUp' });
    expect(active()?.textContent).toBe('Acabados');
    fireEvent.keyDown(search(), { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('acabados');
  });

  it('opens searching the letter typed on it, and Escape closes it back on the field', () => {
    render(<Select />);
    fireEvent.keyDown(trigger(), { key: 'm' });
    expect((search() as HTMLInputElement).value).toBe('m');
    fireEvent.keyDown(search(), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('closes when the pointer goes down elsewhere', () => {
    render(
      <>
        <Select />
        <p>Fuera</p>
      </>,
    );
    fireEvent.click(trigger());
    fireEvent.pointerDown(screen.getByText('Fuera'));
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('lets the choice go', () => {
    const onChange = vi.fn();
    render(<Select onChange={onChange} />);
    fireEvent.click(trigger());
    fireEvent.click(screen.getByRole('option', { name: 'Colado de losa N3' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quitar actividad' }));
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(trigger().textContent).toContain('Elegir actividad');
    expect(screen.queryByRole('button', { name: 'Quitar actividad' })).toBeNull();
  });
});
