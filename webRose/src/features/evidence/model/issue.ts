/**
 * An incidencia of the obra (DEC-031): an event that needs follow-up, correction or a decision,
 * reported with its evidence (photos, what happened and where) and followed through its life
 * cycle (DEC-032), Abierta → En atención → Cerrada, where every change is a new record of its
 * history and nothing is edited or deleted (docs/product/02-dominio.md). Notes left on it are
 * records too, which change nothing of its state (DEC-034), and a note may point at what it says
 * with a mark drawn on one of its photos (DEC-035). Stored in the local SQLite database (DEC-018)
 * until apiRose has it.
 */

import type { PhotoMark } from './photo-mark';

export type IssueStatus = 'open' | 'attending' | 'closed';
export type IssueKind = 'quality' | 'safety' | 'delay' | 'material' | 'design';
export type IssuePriority = 'normal' | 'high' | 'critical';
/** What a record of the history did: the report itself, each change of state, or a note left. */
export type IssueEventKind = 'reported' | 'attending' | 'closed' | 'reopened' | 'note';
/** A record that moves the incidencia through its life cycle: all of them but a note. */
type StateKind = Exclude<IssueEventKind, 'note'>;
/** A change of state someone asks for, by the button they press. */
export type IssueChange = 'attend' | 'close' | 'reopen';
/** What a form adds to the history: a change of state, or a note, which any state takes. */
export type IssueRecord = IssueChange | 'note';

export const ISSUE_KINDS: readonly IssueKind[] = [
  'quality',
  'safety',
  'delay',
  'material',
  'design',
];
export const ISSUE_PRIORITIES: readonly IssuePriority[] = ['normal', 'high', 'critical'];

export const statusLabel: Record<IssueStatus, string> = {
  open: 'Abierta',
  attending: 'En atención',
  closed: 'Cerrada',
};

export const kindLabel: Record<IssueKind, string> = {
  quality: 'Calidad',
  safety: 'Seguridad',
  delay: 'Retraso',
  material: 'Material',
  design: 'Diseño',
};

export const priorityLabel: Record<IssuePriority, string> = {
  normal: 'Normal',
  high: 'Alta',
  critical: 'Crítica',
};

export const eventLabel: Record<IssueEventKind, string> = {
  reported: 'Reportada',
  attending: 'En atención',
  closed: 'Cerrada',
  reopened: 'Reabierta',
  note: 'Nota',
};

/** Limits of what a report carries; the form and the server action both hold to them. */
export const TITLE_MAX = 160;
export const PLACE_MAX = 60;
export const ASSIGNEE_MAX = 60;
export const NOTE_MAX = 400;
/** The report's comments run longer than a change's note: what was seen, since when, who knows. */
export const COMMENTS_MAX = 1000;
/** A note left on an incidencia, with its blocks (note-blocks.ts), runs longer still. */
export const ISSUE_NOTE_MAX = 2000;
export const PHOTOS_MAX = 6;
export const CLOSING_PHOTOS_MAX = 4;
export const PHOTO_BYTES_MAX = 10 * 1024 * 1024;
export const MINI_BYTES_MAX = 400 * 1024;

/** The formats a photo may come in: raster images only, never SVG, which can carry scripts. */
export const PHOTO_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'image/avif',
  'image/gif',
];

/** Formats a browser may leave untyped, such as HEIC on a desktop, by the file's extension. */
const TYPE_BY_EXTENSION: Record<string, string> = { heic: 'image/heic', heif: 'image/heif' };

/** A photo's format, from its type or, where the browser gives none, its name; `null` if none. */
export function photoType(name: string, type: string): string | null {
  const extension = name.split('.').pop()?.toLowerCase() ?? '';
  const known = type || TYPE_BY_EXTENSION[extension] || '';
  return PHOTO_TYPES.includes(known) ? known : null;
}

/** Where the device was when a record was made, as the browser gave it: degrees and metres. */
export type DeviceFix = { latitude: number; longitude: number; accuracy: number };

/** A photo of the evidence, without its bytes, which the photo route serves. */
export type IssuePhoto = {
  id: string;
  name: string;
  type: string;
  size: number;
  /** SHA-256 of the file as it was received, in hex. */
  sha256: string;
  /** When the camera took it (EXIF), else when the file was last changed; `null` if unknown. */
  takenAt: string | null;
  /** Where the camera says it was taken (EXIF GPS), when it says. */
  takenWhere: { latitude: number; longitude: number } | null;
  /** Whether a small copy was made on the device, for lists. */
  hasMini: boolean;
};

/** A record of the incidencia's history: its report or a change of state. */
export type IssueEvent = {
  id: string;
  kind: IssueEventKind;
  /** What it says besides: the report's comments, the reason to reopen, how it was solved. */
  note: string | null;
  /** The device it was made on, as people say it: `iPhone · Safari`. */
  device: string;
  fix: DeviceFix | null;
  /** The device's clock when it was made, and the server's when it was stored. */
  capturedAt: string;
  receivedAt: string;
  photos: IssuePhoto[];
  /** What a note points at with the brush on one of the incidencia's photos (DEC-035). */
  mark: PhotoMark | null;
};

/** The program activity an incidencia affects, by name, as it was when it was reported. */
export type IssueActivity = { program: string; name: string };

export type Issue = {
  id: string;
  /** Its number in the obra, from 1: INC-001. */
  number: number;
  /** What happened. */
  title: string;
  /** Where: frente, nivel or zona, as the people on site say it. */
  place: string;
  kind: IssueKind;
  priority: IssuePriority;
  activity: IssueActivity | null;
  assignee: string | null;
  /** The day it must be solved by, `YYYY-MM-DD`. */
  dueOn: string | null;
  /** Where it stands: the state its latest record left it in. */
  status: IssueStatus;
  /** Its history, oldest first; the first record is the report. */
  events: IssueEvent[];
};

/** An activity of the obra's programs in force that an incidencia can point at. */
export type ActivityChoice = IssueActivity & { critical: boolean; underWay: boolean };

const STATUS_AFTER: Record<StateKind, IssueStatus> = {
  reported: 'open',
  attending: 'attending',
  closed: 'closed',
  reopened: 'open',
};

/** Where a history leaves the incidencia: the state its latest change left, notes aside. */
export function statusOf(events: readonly Pick<IssueEvent, 'kind'>[]): IssueStatus {
  const last = events.findLast((event) => event.kind !== 'note');
  return last ? STATUS_AFTER[last.kind as StateKind] : 'open';
}

/** The records that moved the incidencia, oldest first: its report and each change of state. */
export function changesOf<T extends Pick<IssueEvent, 'kind'>>(events: readonly T[]): T[] {
  return events.filter((event) => event.kind !== 'note');
}

/** The notes left on the incidencia, oldest first. */
export function notesOf<T extends Pick<IssueEvent, 'kind'>>(events: readonly T[]): T[] {
  return events.filter((event) => event.kind === 'note');
}

/** A note left with a mark on a photo, and the mark's number in its incidencia, from 1. */
export type MarkedNote = { note: IssueEvent; mark: PhotoMark; number: number };

/** The marks left on the incidencia's photos, numbered in the order their notes were left. */
export function marksOf(issue: Pick<Issue, 'events'>): MarkedNote[] {
  return notesOf(issue.events)
    .filter((note) => note.mark !== null)
    .map((note, index) => ({ note, mark: note.mark!, number: index + 1 }));
}

const CHANGES: Record<IssueStatus, readonly IssueChange[]> = {
  open: ['attend', 'close'],
  attending: ['close'],
  closed: ['reopen'],
};

/** What can be done to an incidencia in this state: attended or closed while open, and so on. */
export function changesFrom(status: IssueStatus): readonly IssueChange[] {
  return CHANGES[status];
}

/** Whether an incidencia in this state takes the record: a note always, a change if it allows it. */
export function allows(status: IssueStatus, record: IssueRecord): boolean {
  return record === 'note' || changesFrom(status).includes(record);
}

const RECORD_OF: Record<IssueRecord, IssueEventKind> = {
  attend: 'attending',
  close: 'closed',
  reopen: 'reopened',
  note: 'note',
};

/** The record a change, or a note, adds to the history. */
export function recordOf(change: IssueRecord): IssueEventKind {
  return RECORD_OF[change];
}

export function issueCode(number: number): string {
  return `INC-${String(number).padStart(3, '0')}`;
}

/** Every photo of the incidencia, the report's first. */
export function photosOf(issue: Pick<Issue, 'events'>): IssuePhoto[] {
  return issue.events.flatMap((event) => event.photos);
}

/** When it was reported, by the device's clock. */
export function reportedAt(issue: Pick<Issue, 'events'>): string {
  return issue.events[0]?.capturedAt ?? '';
}

const PRIORITY_RANK: Record<IssuePriority, number> = { critical: 0, high: 1, normal: 2 };

/**
 * The obra's incidencias as the list reads them: those still to solve first, critical before
 * high before normal and newest first within each; then the closed ones, latest closed first.
 */
export function sortIssues(issues: readonly Issue[]): { active: Issue[]; closed: Issue[] } {
  const lastChange = (issue: Issue) => changesOf(issue.events).at(-1)?.capturedAt ?? '';
  const newest = (a: Issue, b: Issue) => lastChange(b).localeCompare(lastChange(a));
  const active = issues
    .filter((issue) => issue.status !== 'closed')
    .sort(
      (a, b) =>
        PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
        reportedAt(b).localeCompare(reportedAt(a)),
    );
  const closed = issues.filter((issue) => issue.status === 'closed').sort(newest);
  return { active, closed };
}

/** Days from `from` to `to`, both `YYYY-MM-DD`. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** What a due day means today, for an incidencia not closed yet; `late` once it has passed. */
export function dueText(dueOn: string, today: string): { text: string; late: boolean } {
  const days = daysBetween(today, dueOn);
  if (days < 0) {
    const ago = -days === 1 ? 'ayer' : `hace ${-days} días`;
    return { text: `Venció ${ago}`, late: true };
  }
  if (days === 0) return { text: 'Vence hoy', late: false };
  if (days === 1) return { text: 'Vence mañana', late: false };
  return { text: `Vence en ${days} días`, late: false };
}

export type IssueCounts = { active: number; critical: number; late: number; closed: number };

/** What the page's row says: how many are still to solve, how many critical or late, closed. */
export function countIssues(issues: readonly Issue[], today: string): IssueCounts {
  const active = issues.filter((issue) => issue.status !== 'closed');
  return {
    active: active.length,
    critical: active.filter((issue) => issue.priority === 'critical').length,
    late: active.filter((issue) => issue.dueOn !== null && dueText(issue.dueOn, today).late).length,
    closed: issues.length - active.length,
  };
}

/** Places and names the obra already used, most recent first, for a click instead of typing. */
export function recentValues(
  issues: readonly Issue[],
  pick: (issue: Issue) => string | null,
  max = 4,
): string[] {
  const byNewest = [...issues].sort((a, b) => reportedAt(b).localeCompare(reportedAt(a)));
  const values: string[] = [];
  for (const issue of byNewest) {
    const value = pick(issue)?.trim();
    const known = values.some((other) => other.toLowerCase() === value?.toLowerCase());
    if (!value || known) continue;
    values.push(value);
    if (values.length >= max) break;
  }
  return values;
}

/** What saving a report or a change did, for the form that asked. */
export type IssueFormState =
  | { status: 'idle' }
  | { status: 'error'; message: string }
  | { status: 'saved'; id: string; number: number };

export const idleIssueForm: IssueFormState = { status: 'idle' };

/** Reports an incidencia from the form's data: its fields, photos and the device's stamp. */
export type ReportAction = (state: IssueFormState, data: FormData) => Promise<IssueFormState>;
