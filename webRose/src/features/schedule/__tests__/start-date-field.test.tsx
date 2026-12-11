import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { StartDateField } from '../components/start-date-field';

/** The field as a form holds it, today being Tuesday 8 December 2026. */
function Field({ initial = '', days = null }: { initial?: string; days?: number | null }) {
  const [value, setValue] = useState(initial);
  return (
    <StartDateField
      value={value}
      onChange={setValue}
      today="2026-12-08"
      days={days}
      name="startsOn"
    />
  );
}

/**
 * The field with the program's end in hand too, as the details step holds it: the file's program
 * runs 38 days and may be shrunk to 2.
 */
function Stretchable({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  const [endDay, setEndDay] = useState<number | null>(null);
  return (
    <>
      <StartDateField
        value={value}
        onChange={setValue}
        today="2026-12-08"
        days={endDay ?? 38}
        end={{ fileDays: 38, shortest: 2, onDays: setEndDay }}
      />
      <output aria-label="Fin pedido">{endDay ?? 'como el archivo'}</output>
    </>
  );
}

function calendar(name = 'Fecha de inicio'): HTMLElement {
  return screen.getByRole('group', { name });
}

function chips(group: string): string[] {
  return within(screen.getByRole('group', { name: group }))
    .getAllByRole('button')
    .map(
      (chip) => `${chip.textContent}${chip.getAttribute('aria-pressed') === 'true' ? ' ✓' : ''}`,
    );
}

function day(name: string): HTMLElement {
  return within(calendar()).getByRole('button', { name });
}

/** The switch over the month, `Inicio` or `Fin`. */
function end(name: 'Inicio' | 'Fin'): HTMLElement {
  return within(screen.getByRole('group', { name: 'Qué fecha eliges' })).getByRole('button', {
    name,
  });
}

/** What the summary says under its pages, if anything. */
function foot(container: HTMLElement): string | null {
  return container.querySelector('.date-sum__foot .field__hint')?.textContent ?? null;
}

describe('StartDateField', () => {
  it('shows the month from the start, and picks the day in a click on it', () => {
    const { container } = render(<Field days={196} />);
    expect(screen.getByRole('grid', { name: 'diciembre de 2026' })).toBeDefined();
    expect(screen.getByText('Inicio: sin elegir.')).toBeDefined();
    expect(foot(container)).toBe('Elige en el calendario el día en que arranca la obra.');
    // The month is the one way to pick it: no suggested days beside it.
    expect(screen.queryByRole('group', { name: 'Fechas sugeridas' })).toBeNull();

    fireEvent.click(day('lunes, 14 de diciembre de 2026'));

    expect(day('lunes, 14 de diciembre de 2026').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Inicio: lunes, 14 de diciembre de 2026.')).toBeDefined();
    expect(screen.getByText('Fin: domingo, 27 de junio de 2027.')).toBeDefined();
    // Picked by hand, nothing is left to say under the pages.
    expect(foot(container)).toBeNull();
    const sent = container.querySelector<HTMLInputElement>('input[name="startsOn"]');
    expect(sent?.value).toBe('2026-12-14');
  });

  it('moves through the month by keyboard and picks the day focused, staying open', () => {
    render(<Field />);
    const today = day('martes, 8 de diciembre de 2026');
    expect(today.getAttribute('aria-current')).toBe('date');
    expect(today.tabIndex).toBe(0);

    fireEvent.keyDown(today, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(day('miércoles, 9 de diciembre de 2026'));
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(day('miércoles, 16 de diciembre de 2026'));
    // A month on, the grid turns with it; Home goes back to the week's Monday.
    fireEvent.keyDown(document.activeElement!, { key: 'PageDown' });
    expect(screen.getByRole('grid', { name: 'enero de 2027' })).toBeDefined();
    expect(document.activeElement).toBe(day('sábado, 16 de enero de 2027'));
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(document.activeElement).toBe(day('lunes, 11 de enero de 2027'));

    fireEvent.click(document.activeElement!);

    expect(screen.getByRole('grid', { name: 'enero de 2027' })).toBeDefined();
    expect(day('lunes, 11 de enero de 2027').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Inicio: lunes, 11 de enero de 2027.')).toBeDefined();
  });

  it('leaves the days of the months around the month in view out of reach', () => {
    render(<Field />);
    // December 2026 starts on a Tuesday: its first week shows Monday 30 November, faint.
    expect(screen.getAllByRole('row')).toHaveLength(7);
    expect(
      within(calendar()).queryByRole('button', { name: 'lunes, 30 de noviembre de 2026' }),
    ).toBeNull();
  });

  it('jumps to a far month through the year’s months', () => {
    render(<Field />);
    fireEvent.click(screen.getByRole('button', { name: 'Elegir mes: diciembre de 2026' }));
    const months = screen.getByRole('group', { name: 'Meses de 2026' });
    expect(screen.getByRole('button', { name: 'Año siguiente' })).toBeDefined();
    expect(within(months).getByRole('button', { name: 'dic' }).getAttribute('aria-current')).toBe(
      'date',
    );

    fireEvent.click(within(months).getByRole('button', { name: 'mar' }));

    expect(screen.getByRole('grid', { name: 'marzo de 2026' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(screen.getByRole('grid', { name: 'febrero de 2026' })).toBeDefined();
  });

  it('brings into view the month of a day set from outside while another was shown', () => {
    const fixed = { onChange: () => undefined, today: '2026-12-08' };
    const { rerender } = render(<StartDateField value="" {...fixed} />);
    for (let step = 0; step < 3; step += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    }
    expect(screen.getByRole('grid', { name: 'marzo de 2027' })).toBeDefined();

    rerender(<StartDateField value="2026-12-21" {...fixed} />);

    expect(screen.getByRole('grid', { name: 'diciembre de 2026' })).toBeDefined();
    expect(day('lunes, 21 de diciembre de 2026').getAttribute('aria-pressed')).toBe('true');
  });

  it('says where the program ends and marks its last day in the month', () => {
    const { container } = render(<Field initial="2027-01-04" days={38} />);
    expect(screen.getByText('Inicio: lunes, 4 de enero de 2027.')).toBeDefined();
    expect(screen.getByText('Fin: miércoles, 10 de febrero de 2027.')).toBeDefined();
    expect(screen.getByText('38 días')).toBeDefined();
    // From the 4th to the end of January, a band per week.
    expect(container.querySelectorAll('.cal-span i')).toHaveLength(4);

    fireEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }));

    const last = day('miércoles, 10 de febrero de 2027, termina el programa');
    expect(last.hasAttribute('data-mark')).toBe(true);
    expect(container.querySelectorAll('.cal-span i')).toHaveLength(2);
  });

  it('hands the calendar the end, which stretches the program from its start', () => {
    const { container } = render(<Stretchable initial="2027-01-04" />);
    expect(foot(container)).toBeNull();
    expect(screen.queryByRole('group', { name: 'Plazos sugeridos' })).toBeNull();

    fireEvent.click(end('Fin'));

    expect(end('Fin').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('grid', { name: 'febrero de 2027' })).toBeDefined();
    const fin = within(calendar('Fecha de fin'));
    expect(fin.getByRole('button', { name: 'miércoles, 10 de febrero de 2027' })).toBeDefined();
    expect(foot(container)).toBe('Cada actividad se alarga o se acorta en proporción.');
    expect(chips('Plazos sugeridos')).toEqual([
      'Como el archivo ✓',
      '+7 días',
      '+15 días',
      '+30 días',
    ]);

    fireEvent.click(fin.getByRole('button', { name: 'miércoles, 17 de febrero de 2027' }));

    expect(screen.getByRole('status', { name: 'Fin pedido' }).textContent).toBe('45');
    expect(screen.getByText('Fin: miércoles, 17 de febrero de 2027.')).toBeDefined();
    expect(screen.getByText('Dura 45 días, 7 días más que el archivo.')).toBeDefined();
    expect(chips('Plazos sugeridos')).toEqual([
      'Como el archivo',
      '+7 días ✓',
      '+15 días',
      '+30 días',
    ]);
    // The start stays: before it and the shortest program after it, the days are out of reach.
    fireEvent.click(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(
      fin.getByRole('button', { name: 'lunes, 4 de enero de 2027, empieza el programa' }),
    ).toHaveProperty('disabled', true);
    expect(fin.getByRole('button', { name: 'martes, 5 de enero de 2027' })).toHaveProperty(
      'disabled',
      false,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Como el archivo' }));
    expect(screen.getByRole('status', { name: 'Fin pedido' }).textContent).toBe('como el archivo');
    expect(screen.getByText('Dura 38 días.')).toBeDefined();

    fireEvent.click(end('Inicio'));
    expect(calendar()).toBeDefined();
    expect(screen.queryByRole('group', { name: 'Plazos sugeridos' })).toBeNull();
    expect(foot(container)).toBeNull();
  });

  it('says over the month which end a day picked sets, the switch its one control', () => {
    const { container } = render(<Stretchable initial="2027-01-04" />);
    expect(end('Inicio').getAttribute('aria-pressed')).toBe('true');
    expect(end('Fin').getAttribute('aria-pressed')).toBe('false');
    // Under the pointer, a day says what picking it makes it.
    const tag = (cell: HTMLElement) => cell.querySelector('.cal-day__tag')?.textContent;
    expect(tag(day('lunes, 11 de enero de 2027'))).toBe('Inicio');
    // The pages only show the dates; the one the calendar sets has its name lit.
    expect(screen.queryByRole('button', { name: /^(Inicio|Fin): / })).toBeNull();
    const lit = () => container.querySelector('.date-tile[data-active] .date-tile__label');
    expect(lit()?.textContent).toBe('Inicio');

    fireEvent.click(end('Fin'));

    expect(end('Fin').getAttribute('aria-pressed')).toBe('true');
    expect(end('Inicio').getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('grid', { name: 'febrero de 2027' })).toBeDefined();
    const fin = within(calendar('Fecha de fin'));
    expect(tag(fin.getByRole('button', { name: 'miércoles, 17 de febrero de 2027' }))).toBe('Fin');
    expect(lit()?.textContent).toBe('Fin');

    fireEvent.click(end('Inicio'));

    expect(end('Inicio').getAttribute('aria-pressed')).toBe('true');
    expect(calendar()).toBeDefined();
    expect(lit()?.textContent).toBe('Inicio');
  });

  it('names the start over the month when it picks the start alone', () => {
    render(<Field initial="2027-02-01" />);
    expect(screen.queryByRole('group', { name: 'Qué fecha eliges' })).toBeNull();
    expect(within(calendar()).getByText('Fecha de inicio')).toBeDefined();
    expect(day('martes, 2 de febrero de 2027').querySelector('.cal-day__tag')?.textContent).toBe(
      'Inicio',
    );
  });

  it('without a start, brings it back from the end picked by the program’s days', () => {
    render(<Stretchable />);
    fireEvent.click(end('Fin'));
    expect(screen.getByText('Elige el fin y el inicio se calcula con sus 38 días.')).toBeDefined();

    fireEvent.click(
      within(calendar('Fecha de fin')).getByRole('button', {
        name: 'jueves, 31 de diciembre de 2026',
      }),
    );

    expect(screen.getByText('Inicio: martes, 24 de noviembre de 2026.')).toBeDefined();
    expect(screen.getByText('Fin: jueves, 31 de diciembre de 2026.')).toBeDefined();
    expect(screen.getByRole('status', { name: 'Fin pedido' }).textContent).toBe('como el archivo');
  });

  it('without the program’s length, says the start day alone', () => {
    const { container } = render(<Field initial="2027-02-01" />);
    expect(screen.getByText('Inicio: lunes, 1 de febrero de 2027.')).toBeDefined();
    expect(screen.queryByText(/^Fin: /)).toBeNull();
    expect(container.querySelector('.cal-span')).toBeNull();
  });
});
