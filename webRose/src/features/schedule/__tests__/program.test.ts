import { describe, expect, it } from 'vitest';
import {
  cumulativeAt,
  isCritical,
  latestFinishDay,
  programCost,
  programEndDay,
  programmedCurve,
  type WorkProgram,
} from '../model/program';
import { dayOf, formatDayRange, formatDays, formatMoney } from '../model/program-format';
import { sampleProgram } from './program-fixture';

const [preliminares, cimentacion, instalaciones] = sampleProgram.activities;

describe('program model', () => {
  it('interpolates programmed progress between the file’s percentages', () => {
    if (!cimentacion || !instalaciones) throw new Error('fixture changed');
    expect(cumulativeAt(cimentacion, 6)).toBe(0);
    expect(cumulativeAt(cimentacion, 13)).toBeCloseTo(0.3);
    expect(cumulativeAt(cimentacion, 20)).toBeCloseTo(0.6);
    expect(cumulativeAt(cimentacion, 40)).toBe(1);
    expect(cumulativeAt(instalaciones, 30)).toBe(0);
  });

  it('spreads progress evenly when the file has no percentages', () => {
    if (!instalaciones) throw new Error('fixture changed');
    const even = { ...instalaciones, plannedProgress: [] };
    expect(cumulativeAt(even, 34)).toBeCloseTo(0.5);
    expect(cumulativeAt(even, 38)).toBe(1);
  });

  it('builds the programmed S-curve weighted by amount', () => {
    expect(programmedCurve(sampleProgram)).toEqual([
      { period: sampleProgram.calendar.periods[0], cumulative: (2800 / 4500) * 100, amount: 2800 },
      { period: sampleProgram.calendar.periods[1], cumulative: 100, amount: 1700 },
    ]);
  });

  it('weights the curve by duration when an amount is missing', () => {
    const program: WorkProgram = {
      ...sampleProgram,
      activities: sampleProgram.activities.map((activity, index) =>
        index === 2 ? { ...activity, cost: null } : activity,
      ),
    };
    const [first] = programmedCurve(program);
    expect(first?.amount).toBeNull();
    expect(first?.cumulative).toBeCloseTo(((6 + 24 * 0.6) / 38) * 100);
    expect(programCost(program)).toBeNull();
  });

  it('knows the critical path, the float and the end', () => {
    expect(sampleProgram.activities.filter(isCritical).map((activity) => activity.name)).toEqual([
      'PRELIMINARES',
      'CIMENTACIÓN',
    ]);
    if (!instalaciones || !preliminares) throw new Error('fixture changed');
    expect(latestFinishDay(instalaciones)).toBe(40);
    expect(latestFinishDay({ ...preliminares, floatDays: null })).toBeNull();
    expect(programEndDay(sampleProgram)).toBe(38);
    expect(programCost(sampleProgram)).toBe(4500);
  });
});

describe('program formats', () => {
  it('writes days, dates and money for Mexico', () => {
    expect(formatDayRange(31, 38, null)).toBe('días 31–38');
    expect(formatDayRange(6, 6, null)).toBe('día 6');
    expect(formatDayRange(1, 1, '2027-01-04')).toBe(
      new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
        Date.UTC(2027, 0, 4),
      ),
    );
    expect(dayOf('2027-01-04', '2027-01-10')).toBe(7);
    expect(formatDays(1)).toBe('1 día');
    expect(formatDays(47)).toBe('47 días');
    expect(formatMoney(1473711.7267, true)).toBe('$1,473,711.73');
    expect(formatMoney(267999.531)).toBe('$268,000');
  });
});
