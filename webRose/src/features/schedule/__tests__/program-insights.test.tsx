import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProgramInsights } from '..';
import type { WorkProgram } from '../model/program';
import { sampleProgram } from './program-fixture';

const dated: WorkProgram = {
  ...sampleProgram,
  calendar: { ...sampleProgram.calendar, startsOn: '2027-01-04' },
};

function items(name: string): string[] {
  const list = screen.getByRole('heading', { name }).closest('section');
  if (!list) throw new Error(`no card ${name}`);
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.textContent ?? '');
}

describe('ProgramInsights', () => {
  it('lists the critical path in order, with the days of each activity', () => {
    render(<ProgramInsights program={sampleProgram} today="2027-01-15" />);

    expect(
      screen.getByText('2 de 3 actividades sin holgura: si una se atrasa, se atrasa el programa.'),
    ).toBeDefined();
    expect(items('Ruta crítica')).toEqual([
      'PRELIMINARESdías 1–6 · 6 días',
      'CIMENTACIÓNdías 7–30 · 24 días',
    ]);
  });

  it('marks the critical activity under way, or the next one, once the program has a date', () => {
    const { unmount } = render(<ProgramInsights program={dated} today="2027-01-15" />);
    expect(items('Ruta crítica')[1]).toMatch(/^CIMENTACIÓNEn curso/);
    unmount();

    render(<ProgramInsights program={dated} today="2027-01-01" />);
    expect(items('Ruta crítica')[0]).toMatch(/^PRELIMINARESSigue/);
  });

  it('shows where the cost goes, the largest partida first, with its share of the total', () => {
    render(<ProgramInsights program={sampleProgram} today="2027-01-15" />);

    expect(screen.getByText('$4,500')).toBeDefined();
    expect(items('Costo por partida')).toEqual([
      'CIMENTACIÓN$3,00066.7%',
      'PRELIMINARES$1,00022.2%',
      'INSTALACIONES$50011.1%',
    ]);
  });

  it('leaves the cost out when an activity has none, and says when no float is painted', () => {
    const unpriced: WorkProgram = {
      ...sampleProgram,
      activities: sampleProgram.activities.map((activity) => ({
        ...activity,
        cost: null,
        floatDays: null,
      })),
    };
    render(<ProgramInsights program={unpriced} today="2027-01-15" />);

    expect(screen.queryByRole('heading', { name: 'Costo por partida' })).toBeNull();
    expect(
      screen.getByText(
        'La hoja no pinta holguras, así que no se sabe qué actividades son críticas.',
      ),
    ).toBeDefined();
  });
});
