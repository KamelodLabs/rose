import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { StartDateField } from '../components/start-date-field';

type Span = { endDay: number; totalDays: number } | null;

/** The field as a form holds it, today being Tuesday 8 December 2026. */
function Field({ initial = '', span = null }: { initial?: string; span?: Span }) {
  const [value, setValue] = useState(initial);
  return (
    <StartDateField
      value={value}
      onChange={setValue}
      today="2026-12-08"
      span={span}
      name="startsOn"
    />
  );
}

function toggle(shown = /^Fecha de inicio: /): HTMLElement {
  return screen.getByRole('button', { name: shown });
}

function day(name: string): HTMLElement {
  return screen.getByRole('button', { name });
}

describe('StartDateField', () => {
  it('offers today and the next Mondays, and picks one in a click', () => {
    const { container } = render(<Field />);
    expect(toggle().getAttribute('aria-label')).toBe('Fecha de inicio: sin elegir');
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

    expect(toggle().getAttribute('aria-label')).toBe(
      'Fecha de inicio: lunes, 14 de diciembre de 2026',
    );
    expect(screen.getByRole('button', { name: 'lun 14 dic' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    const sent = container.querySelector<HTMLInputElement>('input[name="startsOn"]');
    expect(sent?.value).toBe('2026-12-14');
  });

  it('opens a month from today and moves through it by keyboard', () => {
    render(<Field />);
    fireEvent.click(toggle());

    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('grid', { name: 'diciembre de 2026' })).toBeDefined();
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

    expect(screen.queryByRole('grid')).toBeNull();
    expect(document.activeElement).toBe(toggle(/lunes, 11 de enero de 2027$/));
  });

  it('closes on Escape, giving the focus back to the field', () => {
    render(<Field />);
    fireEvent.click(toggle());
    fireEvent.keyDown(day('martes, 8 de diciembre de 2026'), { key: 'Escape' });

    expect(screen.queryByRole('grid')).toBeNull();
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle());
  });

  it('jumps to a far month through the year’s months', () => {
    render(<Field />);
    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole('button', { name: 'Elegir mes: diciembre de 2026' }));
    const months = screen.getByRole('group', { name: 'Meses de 2026' });
    expect(screen.getByRole('button', { name: 'Año siguiente' })).toBeDefined();

    fireEvent.click(within(months).getByRole('button', { name: 'mar' }));

    expect(screen.getByRole('grid', { name: 'marzo de 2026' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(screen.getByRole('grid', { name: 'febrero de 2026' })).toBeDefined();
  });

  it('says when the program ends from the day picked, and shades its span to that day', () => {
    render(<Field initial="2027-01-04" span={{ endDay: 38, totalDays: 40 }} />);
    expect(screen.getByText(/· día 38 de 40$/).textContent).toBe(
      'Termina el miércoles, 10 de febrero de 2027 · día 38 de 40',
    );

    fireEvent.click(toggle());

    const spanOf = (name: string) => day(name).parentElement?.getAttribute('data-span');
    expect(day('lunes, 4 de enero de 2027').getAttribute('aria-pressed')).toBe('true');
    expect(spanOf('lunes, 4 de enero de 2027')).toBe('start');
    expect(spanOf('martes, 5 de enero de 2027')).toBe('in');
    expect(spanOf('domingo, 3 de enero de 2027')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Mes siguiente' }));
    expect(spanOf('miércoles, 10 de febrero de 2027')).toBe('end');
    expect(spanOf('jueves, 11 de febrero de 2027')).toBeNull();
  });
});
