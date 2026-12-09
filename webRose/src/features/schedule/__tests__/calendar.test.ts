import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  bandsOf,
  cellOf,
  chipDate,
  isIsoDate,
  longDate,
  monthGrid,
  monthLabel,
  monthName,
  monthTicks,
  nextMondays,
  partsOf,
  shiftMonth,
  weekdayOf,
} from '../lib/calendar';

describe('calendar', () => {
  it('reads only real ISO days', () => {
    expect(isIsoDate('2027-01-04')).toBe(true);
    expect(isIsoDate('2027-02-30')).toBe(false);
    expect(isIsoDate('4/1/2027')).toBe(false);
    expect(isIsoDate('')).toBe(false);
  });

  it('moves by days and months, keeping to the month’s last day', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2027-01-15', -1)).toBe('2026-12-15');
    expect(addMonths('2027-01-15', 12)).toBe('2028-01-15');
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
  });

  it('lays every month out in six weeks from Monday', () => {
    expect(weekdayOf('2027-01-04')).toBe(0);
    expect(weekdayOf('2027-01-10')).toBe(6);
    // December 2026 starts on a Tuesday and ends on a Thursday.
    const weeks = monthGrid({ year: 2026, month: 11 });
    expect(weeks).toHaveLength(6);
    expect(weeks[0]).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(weeks[4]?.slice(3, 5)).toEqual(['2026-12-31', '2027-01-01']);
    expect(weeks[5]?.at(-1)).toBe('2027-01-10');
    expect(cellOf(weeks, '2026-12-14')).toEqual({ row: 2, col: 0 });
    expect(cellOf(weeks, '2027-02-01')).toBeNull();
  });

  it('lays the program’s span over the month’s own days, a band per week', () => {
    const december = { year: 2026, month: 11 };
    const grid = monthGrid(december);
    // From Monday the 14th into next year: three weeks, going on past the 31st.
    expect(bandsOf(grid, december, { from: '2026-12-14', to: '2027-06-27' })).toEqual([
      { row: 2, from: 0, to: 6, starts: true, ends: false, before: false, after: false },
      { row: 3, from: 0, to: 6, starts: false, ends: false, before: false, after: false },
      { row: 4, from: 0, to: 3, starts: false, ends: false, before: false, after: true },
    ]);
    // Begun the month before and ended on Wednesday the 9th.
    expect(bandsOf(grid, december, { from: '2026-11-20', to: '2026-12-09' })).toEqual([
      { row: 0, from: 1, to: 6, starts: false, ends: false, before: true, after: false },
      { row: 1, from: 0, to: 2, starts: false, ends: true, before: false, after: false },
    ]);
    expect(bandsOf(grid, december, { from: '2027-01-04', to: '2027-02-10' })).toEqual([]);
  });

  it('marks the months a span crosses at their share of it', () => {
    expect(monthTicks('2026-12-14', '2027-02-10')).toEqual([
      { iso: '2027-01-01', label: 'ene', at: 18 / 58 },
      { iso: '2027-02-01', label: 'feb', at: 49 / 58 },
    ]);
    expect(monthTicks('2027-01-04', '2027-01-20')).toEqual([]);
    expect(monthTicks('2027-01-04', '2027-01-04')).toEqual([]);
  });

  it('offers the Mondays after today, the next first', () => {
    expect(nextMondays('2026-12-08', 3)).toEqual(['2026-12-14', '2026-12-21', '2026-12-28']);
    // From a Monday, the next one is a week later.
    expect(nextMondays('2026-12-14', 1)).toEqual(['2026-12-21']);
  });

  it('says days and months in Mexican Spanish', () => {
    expect(longDate('2027-01-04')).toBe('lunes, 4 de enero de 2027');
    expect(chipDate('2026-12-14')).toBe('lun 14 dic');
    expect(monthLabel({ year: 2027, month: 0 })).toBe('enero de 2027');
    expect(monthName({ year: 2027, month: 0 })).toBe('enero');
    expect(partsOf('2027-06-27')).toEqual({
      weekday: 'domingo',
      day: '27',
      month: 'jun',
      year: '2027',
    });
  });
});
