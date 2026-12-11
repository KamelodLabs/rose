import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  appendChange,
  insertReport,
  listIssues,
  selectPhoto,
  type NewChange,
  type NewReport,
  type Stored,
  type StoredPhoto,
} from '../api/issue-repository';

const OBRA = 'torre-alba-norte';
const OTRA_OBRA = 'hospital-san-jeronimo';
const REPORT_ID = '7d4f9a8e-1c2b-4e5f-8a9b-0c1d2e3f4a5b';

const bytes = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);

function photo(name = 'grieta.jpg', mini: Uint8Array | null = new Uint8Array([9, 9])): StoredPhoto {
  return {
    name,
    type: 'image/jpeg',
    bytes,
    mini,
    takenAt: '2026-12-10T09:41:22-06:00',
    takenWhere: { latitude: 21.0213, longitude: -89.62371 },
  };
}

function report(extra: Partial<NewReport> = {}): NewReport {
  return {
    projectId: OBRA,
    id: REPORT_ID,
    capturedAt: '2026-12-10T15:40:00.000Z',
    receivedAt: '2026-12-10T15:40:02.000Z',
    fix: { latitude: 21.0213, longitude: -89.62371, accuracy: 12 },
    device: 'iPhone · Safari',
    title: 'Grieta en la columna C-4',
    place: 'Nivel 3',
    kind: 'quality',
    priority: 'critical',
    activity: { program: 'Programa general', name: 'Colado de losa N3' },
    assignee: 'Ing. Ramírez',
    dueOn: '2026-12-12',
    note: null,
    photos: [photo()],
    ...extra,
  };
}

let changes = 0;

function change(kind: NewChange['change'], extra: Partial<NewChange> = {}): NewChange {
  changes += 1;
  return {
    projectId: OBRA,
    issueId: REPORT_ID,
    id: `11111111-2222-4333-8444-${String(changes).padStart(12, '0')}`,
    change: kind,
    note: null,
    capturedAt: `2026-12-10T16:${String(changes).padStart(2, '0')}:00.000Z`,
    receivedAt: `2026-12-10T16:${String(changes).padStart(2, '0')}:01.000Z`,
    fix: null,
    device: 'Android · Pixel 8 · Chrome',
    photos: [],
    mark: null,
    ...extra,
  };
}

function stored(result: Stored | string): Stored {
  if (typeof result === 'string') throw new Error(`refused: ${result}`);
  return result;
}

describe('issue repository', () => {
  let database: DatabaseSync;

  beforeEach(() => {
    database = new DatabaseSync(':memory:');
    database.exec('PRAGMA foreign_keys = ON');
  });

  it('starts with no incidencias', () => {
    expect(listIssues(database, OBRA)).toEqual([]);
  });

  it('stores a report as the obra’s first incidencia, with its record and photos', () => {
    expect(insertReport(database, report())).toEqual({ id: REPORT_ID, number: 1 });
    const [issue] = listIssues(database, OBRA);
    expect(issue).toMatchObject({
      id: REPORT_ID,
      number: 1,
      title: 'Grieta en la columna C-4',
      place: 'Nivel 3',
      kind: 'quality',
      priority: 'critical',
      activity: { program: 'Programa general', name: 'Colado de losa N3' },
      assignee: 'Ing. Ramírez',
      dueOn: '2026-12-12',
      status: 'open',
    });
    expect(issue?.events).toHaveLength(1);
    expect(issue?.events[0]).toMatchObject({
      kind: 'reported',
      device: 'iPhone · Safari',
      fix: { latitude: 21.0213, longitude: -89.62371, accuracy: 12 },
      capturedAt: '2026-12-10T15:40:00.000Z',
      receivedAt: '2026-12-10T15:40:02.000Z',
    });
    expect(issue?.events[0]?.photos[0]).toMatchObject({
      name: 'grieta.jpg',
      type: 'image/jpeg',
      size: bytes.byteLength,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      takenAt: '2026-12-10T09:41:22-06:00',
      takenWhere: { latitude: 21.0213, longitude: -89.62371 },
      hasMini: true,
    });
  });

  it('keeps the report’s comments as the note of its first record', () => {
    stored(insertReport(database, report({ note: 'Se avisó al residente.\nYa tenía fisuras.' })));
    const [issue] = listIssues(database, OBRA);
    expect(issue?.events[0]?.note).toBe('Se avisó al residente.\nYa tenía fisuras.');
  });

  it('numbers incidencias per obra', () => {
    stored(insertReport(database, report()));
    const second = stored(
      insertReport(database, report({ id: '2d4f9a8e-1c2b-4e5f-8a9b-0c1d2e3f4a5b' })),
    );
    const elsewhere = stored(
      insertReport(
        database,
        report({ id: '3d4f9a8e-1c2b-4e5f-8a9b-0c1d2e3f4a5b', projectId: OTRA_OBRA }),
      ),
    );
    expect(second.number).toBe(2);
    expect(elsewhere.number).toBe(1);
    expect(listIssues(database, OBRA)).toHaveLength(2);
    expect(listIssues(database, OTRA_OBRA)).toHaveLength(1);
  });

  it('stores a report sent twice once', () => {
    stored(insertReport(database, report()));
    expect(insertReport(database, report({ title: 'Otra vez' }))).toEqual({
      id: REPORT_ID,
      number: 1,
    });
    expect(listIssues(database, OBRA).map((issue) => issue.title)).toEqual([
      'Grieta en la columna C-4',
    ]);
  });

  it('follows the life cycle: attended, closed with its photo, reopened with its reason', () => {
    stored(insertReport(database, report()));
    stored(appendChange(database, change('attend')));
    expect(listIssues(database, OBRA)[0]?.status).toBe('attending');
    stored(appendChange(database, change('close', { photos: [photo('quedo.jpg', null)] })));
    expect(listIssues(database, OBRA)[0]?.status).toBe('closed');
    stored(appendChange(database, change('reopen', { note: 'Volvió a aparecer' })));
    const [issue] = listIssues(database, OBRA);
    expect(issue?.status).toBe('open');
    expect(issue?.events.map((event) => event.kind)).toEqual([
      'reported',
      'attending',
      'closed',
      'reopened',
    ]);
    expect(issue?.events[2]?.photos[0]).toMatchObject({ name: 'quedo.jpg', hasMini: false });
    expect(issue?.events[3]?.note).toBe('Volvió a aparecer');
  });

  it('refuses a change its state does not allow, or of an incidencia of another obra', () => {
    stored(insertReport(database, report()));
    expect(appendChange(database, change('reopen', { note: 'Nada' }))).toBe('not-allowed');
    expect(appendChange(database, change('attend', { projectId: OTRA_OBRA }))).toBe('not-found');
    expect(
      appendChange(database, change('attend', { issueId: '9d4f9a8e-1c2b-4e5f-8a9b-0c1d2e3f4a5b' })),
    ).toBe('not-found');
  });

  it('takes notes in any state without changing it, a note sent twice once', () => {
    stored(insertReport(database, report()));
    stored(appendChange(database, change('attend')));
    const note = change('note', { note: '# Pendientes\n- Cotizar acero' });
    stored(appendChange(database, note));
    stored(appendChange(database, note));
    expect(listIssues(database, OBRA)[0]?.status).toBe('attending');
    stored(appendChange(database, change('close', { photos: [photo('quedo.jpg', null)] })));
    stored(appendChange(database, change('note', { note: 'Revisado' })));
    const [issue] = listIssues(database, OBRA);
    expect(issue?.status).toBe('closed');
    expect(issue?.events.map((event) => event.kind)).toEqual([
      'reported',
      'attending',
      'note',
      'closed',
      'note',
    ]);
    expect(issue?.events[2]?.note).toBe('# Pendientes\n- Cotizar acero');
    expect(appendChange(database, change('reopen', { note: 'Volvió' }))).toEqual({
      id: REPORT_ID,
      number: 1,
    });
  });

  it('keeps a note’s mark on one of the incidencia’s photos, numbered among its marks', () => {
    stored(insertReport(database, report()));
    const [reported] = listIssues(database, OBRA)[0]?.events ?? [];
    const photoId = reported?.photos[0]?.id ?? '';
    const strokes = [
      [
        [0.25, 0.4],
        [0.31, 0.42],
      ],
      [[0.5, 0.5]],
    ] as const;
    const mark = { photoId, ink: 'racing' as const, aspect: 1.5, strokes };
    stored(appendChange(database, change('note', { note: 'Grieta de 2 mm', mark })));
    stored(appendChange(database, change('note', { note: 'Sin marca' })));
    const [issue] = listIssues(database, OBRA);
    expect(issue?.events[1]?.mark).toEqual(mark);
    expect(issue?.events[2]?.mark).toBeNull();
    expect(issue?.status).toBe('open');
  });

  it('refuses a mark on a photo that is not the incidencia’s', () => {
    stored(insertReport(database, report()));
    stored(
      insertReport(
        database,
        report({ id: '2d4f9a8e-1c2b-4e5f-8a9b-0c1d2e3f4a5b', photos: [photo('otra.jpg')] }),
      ),
    );
    const other = listIssues(database, OBRA)[1]?.events[0]?.photos[0]?.id ?? '';
    const strokes = [[[0.5, 0.5]]] as const;
    const mark = { photoId: other, ink: 'glacial' as const, aspect: 1, strokes };
    expect(appendChange(database, change('note', { note: 'Aquí', mark }))).toBe('not-its-photo');
    expect(listIssues(database, OBRA)[0]?.events).toHaveLength(1);
  });

  it('stores a change sent twice once', () => {
    stored(insertReport(database, report()));
    const attend = change('attend');
    stored(appendChange(database, attend));
    expect(appendChange(database, attend)).toEqual({ id: REPORT_ID, number: 1 });
    expect(listIssues(database, OBRA)[0]?.events).toHaveLength(2);
  });

  it('never edits or deletes a record', () => {
    stored(insertReport(database, report()));
    const photoId = listIssues(database, OBRA)[0]?.events[0]?.photos[0]?.id ?? '';
    const mark = { photoId, ink: 'racing' as const, aspect: 1, strokes: [[[0.5, 0.5]]] as const };
    stored(appendChange(database, change('note', { note: 'Aquí', mark })));
    expect(() => database.exec("UPDATE evidence_issues SET title = 'Otra'")).toThrow(/only added/);
    expect(() => database.exec('DELETE FROM evidence_events')).toThrow(/only added/);
    expect(() => database.exec('DELETE FROM evidence_photos')).toThrow(/only added/);
    expect(() => database.exec('DELETE FROM evidence_marks')).toThrow(/only added/);
    expect(() => database.exec("UPDATE evidence_marks SET ink = 'polar'")).toThrow(/only added/);
  });

  it('serves a photo whole or its small copy, falling back to the whole one', () => {
    stored(insertReport(database, report({ photos: [photo(), photo('sin-copia.jpg', null)] })));
    const [first, second] = listIssues(database, OBRA)[0]?.events[0]?.photos ?? [];
    const served = (id: string | undefined, variant: 'original' | 'mini') => {
      const photo = selectPhoto(database, id ?? '', variant);
      return photo ? { type: photo.type, bytes: [...photo.bytes] } : null;
    };
    expect(served(first?.id, 'original')).toEqual({ type: 'image/jpeg', bytes: [...bytes] });
    expect(served(first?.id, 'mini')).toEqual({ type: 'image/jpeg', bytes: [9, 9] });
    expect(served(second?.id, 'mini')).toEqual({ type: 'image/jpeg', bytes: [...bytes] });
    expect(served('no-existe', 'original')).toBeNull();
  });
});
