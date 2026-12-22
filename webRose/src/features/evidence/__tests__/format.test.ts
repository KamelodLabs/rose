import { describe, expect, it } from 'vitest';
import {
  addDays,
  dueChoices,
  formatBytes,
  formatDay,
  formatFix,
  formatMoment,
  formatPlace,
} from '../model/format';

const TODAY = '2026-12-10';

describe('formatMoment', () => {
  it('names today and yesterday, and the date before, in Mexico City', () => {
    expect(formatMoment('2026-12-10T15:41:00.000Z', TODAY)).toBe('Hoy, 09:41');
    expect(formatMoment('2026-12-10T00:20:00.000Z', TODAY)).toBe('Ayer, 18:20');
    expect(formatMoment('2026-12-08T13:15:00.000Z', TODAY)).toBe('8 dic, 07:15');
    expect(formatMoment('2025-12-08T13:15:00.000Z', TODAY)).toBe('8 dic 2025, 07:15');
  });

  it('reads a camera clock without offset as written', () => {
    expect(formatMoment('2026-12-10T09:41:22', TODAY)).toBe('Hoy, 09:41');
    expect(formatMoment('2026-12-09T23:05:00', TODAY)).toBe('Ayer, 23:05');
  });

  it('says nothing of a moment it cannot read', () => {
    expect(formatMoment('', TODAY)).toBe('');
  });
});

describe('places, sizes and days', () => {
  it('writes a place to about a metre, with its accuracy', () => {
    expect(formatPlace({ latitude: 21.0213, longitude: -89.623712 })).toBe('21.02130, -89.62371');
    expect(formatFix({ latitude: 21.0213, longitude: -89.623712, accuracy: 11.6 })).toBe(
      '21.02130, -89.62371 · ±12 m',
    );
  });

  it('writes sizes in KB or MB', () => {
    expect(formatBytes(512)).toBe('1 KB');
    expect(formatBytes(640 * 1024)).toBe('640 KB');
    expect(formatBytes(3.24 * 1024 * 1024)).toBe('3.2 MB');
  });

  it('counts days and names them', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(formatDay('2026-12-11')).toBe('viernes, 11 de diciembre');
    expect(dueChoices(TODAY)).toEqual([
      { label: 'Hoy', day: '2026-12-10' },
      { label: 'Mañana', day: '2026-12-11' },
      { label: 'En 3 días', day: '2026-12-13' },
      { label: 'En 1 semana', day: '2026-12-17' },
    ]);
  });
});
