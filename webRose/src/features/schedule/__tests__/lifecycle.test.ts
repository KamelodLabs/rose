import { describe, expect, it } from 'vitest';
import { actionsFor, baselineOf, closingOf, draftOf, inForceOf } from '../model/lifecycle';
import type { ProgramSummary, RevisionStatus, RevisionSummary } from '../model/program';

function revision(number: number, status: RevisionStatus): RevisionSummary {
  return {
    revision: number,
    status,
    fileName: 'PROGRAMA DE OBRA.xlsx',
    importedAt: '2026-12-08T10:00:00.000Z',
    startsOn: status === 'borrador' ? null : '2027-01-04',
    activatedAt: status === 'borrador' ? null : '2026-12-08T10:00:00.000Z',
    reason: null,
    check: { periodSums: 'match', largestGap: 0 },
  };
}

const program: ProgramSummary = {
  id: '1',
  name: 'Programa general',
  state: 'vigente',
  closing: null,
  revision: 3,
  importedAt: '2026-12-08T10:00:00.000Z',
};

const [draft, inForce, earlier, original] = [
  revision(4, 'borrador'),
  revision(3, 'vigente'),
  revision(2, 'anterior'),
  revision(1, 'anterior'),
];

describe('program life cycle', () => {
  it('finds the draft, the revision in force and the program original', () => {
    const revisions = [draft, inForce, earlier, original];
    expect(draftOf(revisions)).toBe(draft);
    expect(inForceOf(revisions)).toBe(inForce);
    expect(baselineOf(revisions)).toBe(original);
    // A program that was never in force has no original yet.
    expect(baselineOf([draft])).toBeNull();
    expect(inForceOf([draft])).toBeNull();
  });

  it('offers, for the revision in view, what it allows', () => {
    // A first draft: activated, its file changed, or the program deleted.
    expect(actionsFor({ ...program, state: 'borrador' }, draft, [draft])).toEqual({
      primary: 'activate',
      more: ['upload', 'delete'],
    });
    // A draft over a revision in force: activated or discarded.
    expect(actionsFor(program, draft, [draft, inForce])).toEqual({
      primary: 'activate',
      more: ['discard'],
    });
    // The revision in force takes a new one; the program closes once no draft is pending.
    expect(actionsFor(program, inForce, [inForce, earlier])).toEqual({
      primary: 'upload',
      more: ['close'],
    });
    expect(actionsFor(program, inForce, [draft, inForce])).toEqual({
      primary: 'upload',
      more: [],
    });
    // An earlier revision, or a closed program, is read only.
    expect(actionsFor(program, earlier, [inForce, earlier])).toEqual({ primary: null, more: [] });
    expect(
      actionsFor({ ...program, state: 'cerrado', closing: 'concluido' }, inForce, [inForce]),
    ).toEqual({ primary: null, more: [] });
  });

  it('reads a closing reason from a form', () => {
    expect(closingOf('concluido')).toBe('concluido');
    expect(closingOf('sin-efecto')).toBe('sin-efecto');
    expect(closingOf('archivado')).toBeNull();
    expect(closingOf(null)).toBeNull();
  });
});
