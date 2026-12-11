import { describe, expect, it } from 'vitest';
import {
  changesFrom,
  countIssues,
  dueText,
  issueCode,
  photoType,
  recentValues,
  recordOf,
  sortIssues,
  statusOf,
} from '../model/issue';
import { sampleEvent, sampleIssue } from './issue-fixture';

describe('the life cycle of an incidencia (DEC-032)', () => {
  it('reads the state from the latest record', () => {
    expect(statusOf([])).toBe('open');
    expect(statusOf([{ kind: 'reported' }])).toBe('open');
    expect(statusOf([{ kind: 'reported' }, { kind: 'attending' }])).toBe('attending');
    expect(statusOf([{ kind: 'reported' }, { kind: 'closed' }])).toBe('closed');
    expect(statusOf([{ kind: 'reported' }, { kind: 'closed' }, { kind: 'reopened' }])).toBe('open');
  });

  it('allows attending or closing an open one, closing an attended one, reopening a closed one', () => {
    expect(changesFrom('open')).toEqual(['attend', 'close']);
    expect(changesFrom('attending')).toEqual(['close']);
    expect(changesFrom('closed')).toEqual(['reopen']);
  });

  it('adds the record each change names', () => {
    expect(recordOf('attend')).toBe('attending');
    expect(recordOf('close')).toBe('closed');
    expect(recordOf('reopen')).toBe('reopened');
  });
});

describe('the list of incidencias', () => {
  it('codes each by its number in the obra', () => {
    expect(issueCode(4)).toBe('INC-004');
    expect(issueCode(1234)).toBe('INC-1234');
  });

  it('puts what is still to solve first, critical before high before normal, newest first', () => {
    const normalOld = sampleIssue(1);
    const critical = sampleIssue(2, { priority: 'critical' });
    const normalNew = sampleIssue(3);
    const high = sampleIssue(4, { priority: 'high' });
    const closed = sampleIssue(5, {
      status: 'closed',
      events: [
        sampleEvent('reported', '2026-12-09T15:00:00.000Z'),
        sampleEvent('closed', '2026-12-10T18:00:00.000Z'),
      ],
    });
    const { active, closed: done } = sortIssues([normalOld, closed, critical, normalNew, high]);
    expect(active.map((issue) => issue.number)).toEqual([2, 4, 3, 1]);
    expect(done.map((issue) => issue.number)).toEqual([5]);
  });

  it('says what a due day means today', () => {
    expect(dueText('2026-12-08', '2026-12-10')).toEqual({ text: 'Venció hace 2 días', late: true });
    expect(dueText('2026-12-09', '2026-12-10')).toEqual({ text: 'Venció ayer', late: true });
    expect(dueText('2026-12-10', '2026-12-10')).toEqual({ text: 'Vence hoy', late: false });
    expect(dueText('2026-12-11', '2026-12-10')).toEqual({ text: 'Vence mañana', late: false });
    expect(dueText('2026-12-17', '2026-12-10')).toEqual({ text: 'Vence en 7 días', late: false });
  });

  it('counts what is still to solve, critical, late and closed', () => {
    const issues = [
      sampleIssue(1, { priority: 'critical', dueOn: '2026-12-09' }),
      sampleIssue(2, { dueOn: '2026-12-12' }),
      sampleIssue(3, { status: 'closed', dueOn: '2026-12-01' }),
    ];
    expect(countIssues(issues, '2026-12-10')).toEqual({
      active: 2,
      critical: 1,
      late: 1,
      closed: 1,
    });
  });

  it('offers the places used before, most recent first, each once', () => {
    const issues = [
      sampleIssue(1, { place: 'Sótano 1' }),
      sampleIssue(2, { place: 'Nivel 3' }),
      sampleIssue(3, { place: 'nivel 3 ' }),
      sampleIssue(4, { place: 'Azotea' }),
    ];
    expect(recentValues(issues, (issue) => issue.place)).toEqual(['Azotea', 'nivel 3', 'Sótano 1']);
    expect(recentValues(issues, (issue) => issue.assignee)).toEqual([]);
  });
});

describe('photoType', () => {
  it('takes raster photos and refuses SVG and other files', () => {
    expect(photoType('grieta.jpg', 'image/jpeg')).toBe('image/jpeg');
    expect(photoType('grieta.png', 'image/png')).toBe('image/png');
    expect(photoType('plano.svg', 'image/svg+xml')).toBeNull();
    expect(photoType('acta.pdf', 'application/pdf')).toBeNull();
  });

  it('types a HEIC photo the browser left untyped by its name', () => {
    expect(photoType('IMG_0412.HEIC', '')).toBe('image/heic');
    expect(photoType('notas', '')).toBeNull();
  });
});
