import { describe, expect, it } from 'vitest';
import { programEndDay } from '../model/program';
import {
  endDayOf,
  LONGEST_END_DAY,
  shortestEndDay,
  stretchProgram,
} from '../model/program-stretch';
import { sampleProgram } from './program-fixture';

/** Each activity as `start+duration`, with its float and its progress points. */
function shape(program: ReturnType<typeof stretchProgram>) {
  return program.activities.map((activity) => ({
    days: `${activity.startDay}+${activity.durationDays}`,
    float: activity.floatDays,
    points: activity.plannedProgress.map((point) => `${point.cumulative}@${point.day}`),
  }));
}

describe('stretchProgram', () => {
  it('stretches every activity, its float, its progress and the periods in proportion', () => {
    // The sample ends on day 38; to 57 every day lasts a day and a half.
    const stretched = stretchProgram(sampleProgram, 57);
    expect(programEndDay(stretched)).toBe(57);
    expect(shape(stretched)).toEqual([
      { days: '1+9', float: 0, points: ['1@9'] },
      { days: '10+36', float: 0, points: ['0.6@30', '1@45'] },
      { days: '46+12', float: 3, points: ['1@57'] },
    ]);
    expect(stretched.calendar.periods).toEqual([
      { label: '1–30', fromDay: 1, toDay: 30 },
      { label: '31–60', fromDay: 31, toDay: 60 },
    ]);
    expect(stretched.calendar.totalDays).toBe(60);
    expect(stretched.warnings[0]).toEqual({
      level: 'info',
      code: 'stretched',
      cell: null,
      message:
        'El programa se alargó de 38 días a 57 días: cada actividad, en la misma proporción.',
    });
  });

  it('shrinks it the same way, and says so', () => {
    const shrunk = stretchProgram(sampleProgram, 19);
    expect(programEndDay(shrunk)).toBe(19);
    expect(shape(shrunk)).toEqual([
      { days: '1+3', float: 0, points: ['1@3'] },
      { days: '4+12', float: 0, points: ['0.6@10', '1@15'] },
      { days: '16+4', float: 1, points: ['1@19'] },
    ]);
    expect(shrunk.calendar.periods.map((period) => period.label)).toEqual(['1–10', '11–20']);
    expect(shrunk.warnings[0]?.message).toMatch(/^El programa se acortó de 38 días a 19 días/);
  });

  it('keeps every period and activity a day at least, and none past the new end', () => {
    expect(shortestEndDay(sampleProgram)).toBe(2);
    const shortest = stretchProgram(sampleProgram, 2);
    expect(programEndDay(shortest)).toBe(2);
    expect(shape(shortest).map((activity) => activity.days)).toEqual(['1+1', '1+2', '2+1']);
    expect(shortest.calendar.periods.map((period) => period.label)).toEqual(['1–1', '2–2']);
  });

  it('leaves the program as it is when it already ends there', () => {
    expect(stretchProgram(sampleProgram, 38)).toBe(sampleProgram);
  });
});

describe('endDayOf', () => {
  it('reads the end a save asks for, within what the program allows', () => {
    expect(endDayOf(null, sampleProgram)).toBeNull();
    expect(endDayOf('', sampleProgram)).toBeNull();
    expect(endDayOf('52', sampleProgram)).toBe(52);
    expect(endDayOf('2', sampleProgram)).toBe(2);
    expect(endDayOf(String(LONGEST_END_DAY), sampleProgram)).toBe(LONGEST_END_DAY);
  });

  it('refuses what is not a whole day in reach', () => {
    for (const value of ['1', '52.5', 'pronto', String(LONGEST_END_DAY + 1)]) {
      expect(endDayOf(value, sampleProgram)).toBe('invalid');
    }
    expect(endDayOf(new File([], 'fin.txt'), sampleProgram)).toBe('invalid');
  });
});
