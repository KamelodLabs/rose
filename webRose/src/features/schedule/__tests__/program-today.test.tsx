import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { project } from '../components/working-today';
import { ProgramToday } from '../components/program-today';
import type { WorkProgram } from '../model/program';
import { todayIso } from '../model/program-format';
import { readToday } from '../model/today';
import { sampleProgram } from './program-fixture';

/** PRELIMINARES days 1–6 and CIMENTACIÓN 7–30 are critical; INSTALACIONES 31–38 has 2 days. */
const names = (items: { activity: { name: string } }[]) => items.map((item) => item.activity.name);

it('uses working dates for the lookahead without changing the imported baseline', () => {
  const task = sampleProgram.activities[1]!;
  const moved = project(sampleProgram, { start: '2027-01-01', tasks: [{ ...task, startDay: 9 }] });
  expect(readToday(moved, 1).groups.pronto[0]?.days).toBe(8);
  expect(task.startDay).toBe(7);
});
describe('readToday', () => {
  it('puts every activity in one group against today, with what it should have done', () => {
    const reading = readToday(sampleProgram, 20);

    expect(names(reading.groups['en-curso'])).toEqual(['CIMENTACIÓN']);
    expect(reading.groups['en-curso'][0]).toMatchObject({ share: 0.6, days: 11 });
    expect(names(reading.groups.pronto)).toEqual(['INSTALACIONES']);
    expect(reading.groups.pronto[0]?.days).toBe(11);
    expect(names(reading.groups.terminada)).toEqual(['PRELIMINARES']);
    expect(reading.groups.despues).toEqual([]);
    // (1000 × 100% + 3000 × 60%) of 4500.
    expect(reading.programmed.cumulative).toBeCloseTo(62.22, 2);
    expect(reading.programmed.amount).toBeCloseTo(2800, 6);
    expect(reading.endDay).toBe(38);
  });

  it('before the start, looks two weeks ahead and leaves the rest for later', () => {
    const reading = readToday(sampleProgram, 0);

    expect(names(reading.groups.pronto)).toEqual(['PRELIMINARES', 'CIMENTACIÓN']);
    expect(names(reading.groups.despues)).toEqual(['INSTALACIONES']);
    expect(reading.groups.despues[0]?.days).toBe(31);
    expect(reading.programmed.cumulative).toBe(0);
  });

  it('lists critical activities first, and finished ones latest first', () => {
    const early = {
      ...sampleProgram.activities[2]!,
      id: 'act-04',
      name: 'TRAZO',
      startDay: 6,
      durationDays: 2,
    };
    const program: WorkProgram = {
      ...sampleProgram,
      activities: [...sampleProgram.activities, early],
    };
    // On day 4 TRAZO starts sooner (in 2 days), but CIMENTACIÓN (in 3) has no float.
    expect(names(readToday(program, 4).groups.pronto)).toEqual(['CIMENTACIÓN', 'TRAZO']);
    expect(names(readToday(program, 50).groups.terminada)).toEqual([
      'INSTALACIONES',
      'CIMENTACIÓN',
      'TRAZO',
      'PRELIMINARES',
    ]);
  });
});

describe('ProgramToday', () => {
  const dated: WorkProgram = {
    ...sampleProgram,
    calendar: { ...sampleProgram.calendar, startsOn: '2026-11-19' },
  };

  it('reads the program against today for the residente', () => {
    // 8 Dec is day 20 of a program that starts on 19 Nov.
    render(<ProgramToday program={dated} today="2026-12-08" />);

    expect(screen.getByRole('heading', { name: 'Qué toca hoy' })).toBeDefined();
    expect(screen.getByText('Hoy, 8 dic · día 20 de 38')).toBeDefined();
    expect(screen.getByText('62.2%')).toBeDefined();
    expect(screen.getByText('$2,800')).toBeDefined();

    const underWay = screen.getByRole('heading', { name: 'En curso 1' }).parentElement;
    if (!underWay) throw new Error('no group');
    expect(within(underWay).getByText('CIMENTACIÓN')).toBeDefined();
    expect(within(underWay).getByText('(ruta crítica)', { exact: false })).toBeDefined();
    expect(within(underWay).getByText('quedan 11 días')).toBeDefined();
    expect(within(underWay).getByText('60% hoy')).toBeDefined();
    expect(within(underWay).getByText('hasta el 18 dic · sin holgura')).toBeDefined();

    const soon = screen.getByRole('heading', { name: 'Próximos 14 días 1' }).parentElement;
    if (!soon) throw new Error('no group');
    expect(within(soon).getByText('en 11 días')).toBeDefined();
    expect(within(soon).getByText('19 dic – 26 dic · 8 días · holgura de 2 días')).toBeDefined();

    // What is behind is folded, one line each.
    expect(screen.getByText('Terminadas según el programa (1)')).toBeDefined();
    expect(screen.getByText('terminó el 24 nov')).toBeDefined();
    expect(screen.queryByText(/^Más adelante/)).toBeNull();
  });

  it('says when it starts before the start and when it ended after its end', () => {
    const { unmount } = render(<ProgramToday program={dated} today="2026-11-17" />);
    expect(screen.getByText('Arranca el 19 nov, en 2 días')).toBeDefined();
    expect(screen.getByText('Nada en curso hoy.')).toBeDefined();
    unmount();

    const { unmount: unmountEve } = render(<ProgramToday program={dated} today="2026-11-18" />);
    expect(screen.getByText('Arranca mañana, 19 nov')).toBeDefined();
    expect(screen.getByText('mañana')).toBeDefined();
    unmountEve();

    render(<ProgramToday program={dated} today="2027-01-10" />);
    expect(screen.getByText('El programa terminó el 26 dic')).toBeDefined();
    expect(screen.getByText('Nada arranca en las próximas dos semanas.')).toBeDefined();
    expect(screen.getByText('Terminadas según el programa (3)')).toBeDefined();
  });

  it('without a start date, says what the date brings', () => {
    render(<ProgramToday program={sampleProgram} today="2026-12-08" />);

    expect(screen.getByRole('heading', { name: 'Qué toca hoy' })).toBeDefined();
    expect(screen.getByText(/Con la fecha de inicio/)).toBeDefined();
    expect(screen.queryByText('En curso')).toBeNull();
  });
});

describe('todayIso', () => {
  it('is Mexico City’s day: a December evening there is still that day, not UTC’s next one', () => {
    // 9 Dec, 21:30 in Mexico City (UTC−6) is already 10 Dec in UTC.
    expect(todayIso(new Date('2026-12-10T03:30:00Z'))).toBe('2026-12-09');
    expect(todayIso(new Date('2026-12-10T06:30:00Z'))).toBe('2026-12-10');
  });
});
