import { describe, expect, it } from 'vitest';
import type { ProgramActivity, WorkProgram } from '../model/program';
import { compareRevisions } from '../model/program-changes';
import { sampleProgram } from './program-fixture';

const [preliminares, cimentacion, instalaciones] = sampleProgram.activities;

function withActivities(activities: (ProgramActivity | undefined)[]): WorkProgram {
  return { ...sampleProgram, activities: activities.filter((activity) => activity !== undefined) };
}

describe('compareRevisions', () => {
  it('finds nothing to say between a revision and itself', () => {
    expect(compareRevisions(sampleProgram, sampleProgram)).toEqual({
      endDay: { from: 38, to: 38 },
      activities: [],
    });
  });

  it('says which activities end on another day, which are new and which are gone', () => {
    if (!preliminares || !cimentacion || !instalaciones) throw new Error('fixture changed');
    const next = withActivities([
      // The same activity, whatever its accents and capitals.
      { ...cimentacion, name: 'Cimentacion', durationDays: 21 },
      { ...instalaciones, startDay: 33 },
      { ...instalaciones, id: 'act-04', name: 'ACABADOS', startDay: 41, durationDays: 4 },
    ]);

    expect(compareRevisions(sampleProgram, next)).toEqual({
      endDay: { from: 38, to: 44 },
      activities: [
        { name: 'Cimentacion', kind: 'moved', days: -3 },
        { name: 'INSTALACIONES', kind: 'moved', days: 2 },
        { name: 'ACABADOS', kind: 'added' },
        { name: 'PRELIMINARES', kind: 'removed' },
      ],
    });
  });
});
