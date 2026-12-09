import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  chipDate,
  isIsoDate,
  longDate,
  monthLabel,
  nextMondays,
  shiftMonth,
  weekdayOf,
  weeksOf,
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

  it('lays a month out in weeks from Monday', () => {
    expect(weekdayOf('2027-01-04')).toBe(0);
    expect(weekdayOf('2027-01-10')).toBe(6);
    // December 2026 starts on a Tuesday and ends on a Thursday.
    const weeks = weeksOf({ year: 2026, month: 11 });
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(weeks[4]).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      null,
      null,
      null,
    ]);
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
  });
});
