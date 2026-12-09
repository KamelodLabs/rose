import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { activateDraft, closeProgram, deleteProgram, discardDraft } from '../api/program-lifecycle';
import {
  insertProgram,
  insertRevision,
  listPrograms,
  listRevisions,
  type ProgramUpload,
} from '../api/program-repository';
import { sampleProgram } from './program-fixture';

const OBRA = 'torre-alba-norte';
const OTRA_OBRA = 'hospital-san-jeronimo';

const upload: ProgramUpload = {
  fileName: 'PROGRAMA DE OBRA.xlsx',
  fileBytes: new Uint8Array([1, 2, 3]),
  check: { periodSums: 'match', largestGap: 0 },
  program: sampleProgram,
};

const dated: ProgramUpload = {
  ...upload,
  program: { ...sampleProgram, calendar: { ...sampleProgram.calendar, startsOn: '2027-01-04' } },
};

function programId(result: unknown): string {
  if (typeof result !== 'object' || result === null || !('programId' in result)) {
    throw new Error(`refused: ${String(result)}`);
  }
  return String(result.programId);
}

function count(database: DatabaseSync, table: string): number {
  return Number(database.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get()?.count);
}

describe('program life cycle (DEC-027)', () => {
  let database: DatabaseSync;
  /** A program that was never in force: one draft. */
  let draftOnly: string;
  /** A program in force (revision 1) with a draft over it (revision 2). */
  let revised: string;

  beforeEach(() => {
    database = new DatabaseSync(':memory:');
    database.exec('PRAGMA foreign_keys = ON');
    draftOnly = programId(
      insertProgram(
        database,
        { projectId: OBRA, name: 'Instalaciones', upload, activate: false },
        '2026-12-07T18:00:00.000Z',
      ),
    );
    revised = programId(
      insertProgram(
        database,
        { projectId: OBRA, name: 'Programa general', upload: dated, activate: true },
        '2026-12-07T18:00:00.000Z',
      ),
    );
    insertRevision(
      database,
      { projectId: OBRA, programId: revised, upload, activate: false, reason: null },
      '2026-12-07T19:00:00.000Z',
    );
  });

  describe('activateDraft', () => {
    it('puts a first draft in force once it has a start date', () => {
      const input = { projectId: OBRA, programId: draftOnly, startsOn: null, reason: null };
      expect(activateDraft(database, input, '2026-12-08')).toBe('no-date');

      expect(
        activateDraft(database, { ...input, startsOn: '2027-02-01' }, '2026-12-08T10:00:00.000Z'),
      ).toEqual({ programId: draftOnly, revision: 1, status: 'vigente' });
      expect(listRevisions(database, OBRA, draftOnly)).toEqual([
        expect.objectContaining({
          status: 'vigente',
          startsOn: '2027-02-01',
          activatedAt: '2026-12-08T10:00:00.000Z',
          reason: null,
        }),
      ]);
    });

    it('replaces the revision in force only with a reason, keeping it as an earlier one', () => {
      const input = { projectId: OBRA, programId: revised, startsOn: '2027-01-11', reason: null };
      expect(activateDraft(database, input, '2026-12-08')).toBe('no-reason');

      expect(
        activateDraft(
          database,
          { ...input, reason: 'Atraso por lluvias' },
          '2026-12-08T10:00:00.000Z',
        ),
      ).toEqual({ programId: revised, revision: 2, status: 'vigente' });
      expect(listRevisions(database, OBRA, revised)).toEqual([
        expect.objectContaining({ revision: 2, status: 'vigente', reason: 'Atraso por lluvias' }),
        expect.objectContaining({ revision: 1, status: 'anterior' }),
      ]);
      // Nothing left to activate.
      expect(activateDraft(database, input, 'later')).toBe('no-draft');
    });

    it('takes the draft’s own start date when none is given', () => {
      insertRevision(
        database,
        { projectId: OBRA, programId: draftOnly, upload: dated, activate: false, reason: null },
        '2026-12-08',
      );
      expect(
        activateDraft(
          database,
          { projectId: OBRA, programId: draftOnly, startsOn: null, reason: null },
          '2026-12-08',
        ),
      ).toEqual(expect.objectContaining({ status: 'vigente' }));
      expect(listRevisions(database, OBRA, draftOnly)[0]?.startsOn).toBe('2027-01-04');
    });
  });

  describe('discardDraft', () => {
    it('drops the draft and keeps the program in force', () => {
      expect(discardDraft(database, { projectId: OBRA, programId: revised })).toEqual({
        programDeleted: false,
      });
      expect(listRevisions(database, OBRA, revised)).toEqual([
        expect.objectContaining({ revision: 1, status: 'vigente' }),
      ]);
      expect(discardDraft(database, { projectId: OBRA, programId: revised })).toBe('no-draft');
    });

    it('takes a program that was nothing but its draft with it', () => {
      expect(discardDraft(database, { projectId: OBRA, programId: draftOnly })).toEqual({
        programDeleted: true,
      });
      expect(listPrograms(database, OBRA).map(({ id }) => id)).toEqual([revised]);
    });
  });

  describe('deleteProgram', () => {
    it('deletes a program that was never in force, with its files and activities', () => {
      const activities = count(database, 'schedule_program_activities');

      expect(deleteProgram(database, { projectId: OBRA, programId: draftOnly })).toBe(true);
      expect(listPrograms(database, OBRA).map(({ id }) => id)).toEqual([revised]);
      expect(count(database, 'schedule_program_activities')).toBe(
        activities - sampleProgram.activities.length,
      );
    });

    it('never deletes one that was in force, nor another obra’s', () => {
      expect(deleteProgram(database, { projectId: OBRA, programId: revised })).toBe('was-in-force');
      expect(deleteProgram(database, { projectId: OTRA_OBRA, programId: draftOnly })).toBe(
        'not-found',
      );
      expect(listPrograms(database, OBRA)).toHaveLength(2);
    });
  });

  describe('closeProgram', () => {
    it('closes a program in force, which then takes no more changes', () => {
      const input = { projectId: OBRA, programId: revised, closing: 'concluido' as const };
      expect(closeProgram(database, input, 'later')).toBe('has-draft');
      discardDraft(database, { projectId: OBRA, programId: revised });

      expect(closeProgram(database, input, '2026-12-08T10:00:00.000Z')).toBe(true);
      // Closed programs go last.
      expect(listPrograms(database, OBRA)).toEqual([
        expect.objectContaining({ id: draftOnly, state: 'borrador', closing: null }),
        expect.objectContaining({ id: revised, state: 'cerrado', closing: 'concluido' }),
      ]);
      expect(closeProgram(database, input, 'later')).toBe('closed');
      expect(
        insertRevision(
          database,
          { projectId: OBRA, programId: revised, upload: dated, activate: true, reason: 'x' },
          'later',
        ),
      ).toBe('closed');
      expect(
        activateDraft(
          database,
          { projectId: OBRA, programId: revised, startsOn: '2027-01-04', reason: 'x' },
          'later',
        ),
      ).toBe('closed');
      expect(deleteProgram(database, { projectId: OBRA, programId: revised })).toBe('was-in-force');
      // Its revisions stay, read only.
      expect(listRevisions(database, OBRA, revised)).toHaveLength(1);
    });

    it('does not close a program that was never in force: that one is deleted', () => {
      expect(
        closeProgram(
          database,
          { projectId: OBRA, programId: draftOnly, closing: 'sin-efecto' },
          'later',
        ),
      ).toBe('not-in-force');
    });
  });
});
