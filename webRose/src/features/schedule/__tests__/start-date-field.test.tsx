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

function calendar(): HTMLElement {
  return screen.getByRole('group', { name: 'Fecha de inicio' });
}

function day(name: string): HTMLElement {
  return within(calendar()).getByRole('button', { name });
}

describe('StartDateField', () => {
  it('shows the month from the start, and picks a suggested day in a click', () => {
    const { container } = render(<Field days={196} />);
    expect(screen.getByRole('grid', { name: 'diciembre de 2026' })).toBeDefined();
    expect(screen.getByText('Inicio: sin elegir.')).toBeDefined();
    expect(screen.getByText('Elige el día en que arranca la obra.')).toBeDefined();
    const offered = within(screen.getByRole('group', { name: 'Fechas sugeridas' })).getAllByRole(
      'button',
    );
    expect(offered.map((chip) => chip.textContent)).toEqual([
      'Hoy',
      'lun 14 dic',
      'lun 21 dic',
      'lun 28 dic',
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'lun 14 dic' }));

    expect(screen.getByRole('button', { name: 'lun 14 dic' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(day('lunes, 14 de diciembre de 2026').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Inicio: lunes, 14 de diciembre de 2026.')).toBeDefined();
    expect(screen.getByText('Fin: domingo, 27 de junio de 2027.')).toBeDefined();
    expect(screen.queryByText('Elige el día en que arranca la obra.')).toBeNull();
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

  it('brings into view the month of a day suggested while another was shown', () => {
    render(<Field />);
    for (let step = 0; step < 3; step += 1) {
      fireEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    }
    expect(screen.getByRole('grid', { name: 'marzo de 2027' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'lun 21 dic' }));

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
    expect(last.hasAttribute('data-end')).toBe(true);
    expect(container.querySelectorAll('.cal-span i')).toHaveLength(2);
  });

  it('without the program’s length, says the start day alone', () => {
    const { container } = render(<Field initial="2027-02-01" />);
    expect(screen.getByText('Inicio: lunes, 1 de febrero de 2027.')).toBeDefined();
    expect(screen.queryByText(/^Fin: /)).toBeNull();
    expect(container.querySelector('.cal-span')).toBeNull();
  });
});
