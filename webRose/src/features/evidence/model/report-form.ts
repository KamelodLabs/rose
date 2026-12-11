import {
  ASSIGNEE_MAX,
  CLOSING_PHOTOS_MAX,
  COMMENTS_MAX,
  ISSUE_KINDS,
  ISSUE_NOTE_MAX,
  ISSUE_PRIORITIES,
  MINI_BYTES_MAX,
  NOTE_MAX,
  PHOTO_BYTES_MAX,
  PHOTOS_MAX,
  PLACE_MAX,
  photoType,
  TITLE_MAX,
  type DeviceFix,
  type IssueActivity,
  type IssueKind,
  type IssuePriority,
  type IssueRecord,
} from './issue';
import { ASPECT_MAX, ASPECT_MIN, MARK_INKS, readStrokes, type PhotoMark } from './photo-mark';

/**
 * What a report or a change sends, read from its form and checked, before anything is stored. The
 * device makes each record's id (docs/product/02-dominio.md), so sending the same one twice stores
 * it once; its clock gives the moment it was made, and the browser, where it was.
 */

/** A photo sent: the file, the small copy the device made of it (if it could) and its date. */
export type SentPhoto = { file: File; mini: File | null; modifiedAt: string | null };

/** What every record carries: its id, the device's clock and where it was, if it said. */
export type Stamp = {
  id: string;
  capturedAt: string;
  fix: DeviceFix | null;
  /** The phone's model, when the browser gives it. */
  model: string | null;
};

export type ReportInput = Stamp & {
  title: string;
  place: string;
  kind: IssueKind;
  priority: IssuePriority;
  activity: IssueActivity | null;
  assignee: string | null;
  dueOn: string | null;
  /** Its comments, kept as the note of its first record. */
  note: string | null;
  photos: SentPhoto[];
};

/** A change of state, or a note left, on an incidencia already reported. */
export type ChangeInput = Stamp & {
  issueId: string;
  change: IssueRecord;
  note: string | null;
  /** What a note points at with the brush on one of the incidencia's photos (DEC-035). */
  mark: PhotoMark | null;
  photos: SentPhoto[];
};

export type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function field(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

function optional(data: FormData, name: string, max: number): string | null {
  const value = field(data, name).slice(0, max);
  return value === '' ? null : value;
}

function numberOf(data: FormData, name: string): number | null {
  const text = field(data, name);
  const value = text === '' ? Number.NaN : Number(text);
  return Number.isFinite(value) ? value : null;
}

/** Where the device was, if it said and it makes sense: all three numbers, or nothing. */
export function fixOf(data: FormData): DeviceFix | null {
  const latitude = numberOf(data, 'latitude');
  const longitude = numberOf(data, 'longitude');
  const accuracy = numberOf(data, 'accuracy');
  if (latitude === null || longitude === null || accuracy === null) return null;
  const valid = Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 && accuracy >= 0;
  return valid ? { latitude, longitude, accuracy: Math.round(accuracy) } : null;
}

/** The device's moment, if it is a real date; otherwise the server's own. */
function momentOf(text: string, now: Date): string {
  const time = Date.parse(text);
  return Number.isNaN(time) ? now.toISOString() : new Date(time).toISOString();
}

function stampOf(data: FormData, idName: string, now: Date): Parsed<Stamp> {
  const id = field(data, idName).toLowerCase();
  if (!UUID.test(id)) return { ok: false, message: 'Vuelve a intentarlo: faltó el folio.' };
  return {
    ok: true,
    value: {
      id,
      capturedAt: momentOf(field(data, 'capturedAt'), now),
      fix: fixOf(data),
      model: optional(data, 'model', 60),
    },
  };
}

function isFile(value: FormDataEntryValue): value is File {
  return typeof value !== 'string';
}

/** The day a photo's file was last changed, from the milliseconds the device sent. */
function modifiedOf(text: FormDataEntryValue | undefined): string | null {
  const time = typeof text === 'string' ? Number(text) : Number.NaN;
  return Number.isFinite(time) && time > 0 ? new Date(time).toISOString() : null;
}

function photoProblem(file: File): string | null {
  if (!photoType(file.name, file.type)) return `${file.name} no es una foto.`;
  if (file.size > PHOTO_BYTES_MAX)
    return `Cada foto puede pesar hasta 10 MB; ${file.name} pesa más.`;
  return file.size === 0 ? `${file.name} está vacía.` : null;
}

/** The photos sent, each with its small copy and date; at most `max`, each a real image. */
export function sentPhotos(data: FormData, max: number): Parsed<SentPhoto[]> {
  const files = data.getAll('photo').filter(isFile);
  const minis = data.getAll('mini');
  const modified = data.getAll('photoModifiedAt');
  if (files.length > max) {
    const message = max === 0 ? 'Este cambio no lleva fotos.' : `Son ${max} fotos como máximo.`;
    return { ok: false, message };
  }
  const problem = files.map(photoProblem).find((message) => message !== null);
  if (problem) return { ok: false, message: problem };
  return {
    ok: true,
    value: files.map((file, index) => {
      const mini = minis[index];
      const usable = mini && isFile(mini) && mini.size > 0 && mini.size <= MINI_BYTES_MAX;
      return { file, mini: usable ? mini : null, modifiedAt: modifiedOf(modified[index]) };
    }),
  };
}

function choice<T extends string>(value: string, options: readonly T[]): T | null {
  return (options as readonly string[]).includes(value) ? (value as T) : null;
}

function activityOf(data: FormData): IssueActivity | null {
  const program = optional(data, 'activityProgram', 120);
  const name = optional(data, 'activityName', 200);
  return program && name ? { program, name } : null;
}

function dueOf(data: FormData): string | null {
  const day = field(data, 'dueOn');
  return DAY.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`)) ? day : null;
}

/** What the report says about the incidencia itself, or what is missing from it. */
function detailsOf(data: FormData) {
  const title = field(data, 'title').slice(0, TITLE_MAX);
  const place = field(data, 'place').slice(0, PLACE_MAX);
  const kind = choice(field(data, 'kind'), ISSUE_KINDS);
  if (title === '') return { ok: false as const, message: 'Escribe qué pasó.' };
  if (place === '') {
    return { ok: false as const, message: 'Escribe dónde pasó: frente, nivel o zona.' };
  }
  if (!kind) return { ok: false as const, message: 'Elige el tipo de incidencia.' };
  return {
    ok: true as const,
    value: {
      title,
      place,
      kind,
      priority: choice(field(data, 'priority'), ISSUE_PRIORITIES) ?? 'normal',
      activity: activityOf(data),
      assignee: optional(data, 'assignee', ASSIGNEE_MAX),
      dueOn: dueOf(data),
      note: optional(data, 'note', COMMENTS_MAX),
    },
  };
}

/** A report from its form: the incidencia, at least one photo and the device's stamp. */
export function parseReport(data: FormData, now = new Date()): Parsed<ReportInput> {
  const photos = sentPhotos(data, PHOTOS_MAX);
  if (!photos.ok) return photos;
  if (photos.value.length === 0) {
    return { ok: false, message: 'Agrega al menos una foto de la incidencia.' };
  }
  const details = detailsOf(data);
  if (!details.ok) return details;
  const stamp = stampOf(data, 'id', now);
  if (!stamp.ok) return stamp;
  return { ok: true, value: { ...stamp.value, ...details.value, photos: photos.value } };
}

const CHANGES: readonly IssueRecord[] = ['attend', 'close', 'reopen', 'note'];

/**
 * What each record needs beyond the stamp: closing, a photo of how it was left; reopening, why; a
 * note, something written, which for a mark says what it points at.
 */
function changeProblem(
  change: IssueRecord,
  note: string | null,
  photos: number,
  mark: PhotoMark | null,
): string | null {
  if (change === 'close' && photos === 0) return 'Para cerrarla, agrega una foto de cómo quedó.';
  if (change === 'reopen' && !note) return 'Escribe por qué se reabre.';
  if (change === 'note' && !note) return mark ? 'Escribe qué señalas.' : 'Escribe la nota.';
  return null;
}

const UNREAD_MARK = 'No se pudo leer lo que señalaste: vuelve a marcarlo.';

/**
 * A note's mark, if it was left with the brush (DEC-035): which photo, its ink, the photo's shape
 * and the strokes, each point kept inside the photo.
 */
function markOf(data: FormData): Parsed<PhotoMark | null> {
  const photoId = field(data, 'markPhoto').toLowerCase();
  if (photoId === '') return { ok: true, value: null };
  const ink = choice(field(data, 'markInk'), MARK_INKS);
  const aspect = numberOf(data, 'markAspect') ?? 0;
  const strokes = readStrokes(field(data, 'markStrokes'));
  const shaped = aspect >= ASPECT_MIN && aspect <= ASPECT_MAX;
  if (!UUID.test(photoId) || !ink || !shaped || !strokes) {
    return { ok: false, message: UNREAD_MARK };
  }
  return {
    ok: true,
    value: { photoId, ink, aspect: Math.round(aspect * 10_000) / 10_000, strokes },
  };
}

const NO_MARK: Parsed<null> = { ok: true, value: null };

/** What a record carries besides its stamp: its photos, its note and a note's mark, as it needs. */
function contentOf(
  data: FormData,
  change: IssueRecord,
): Parsed<Pick<ChangeInput, 'note' | 'mark' | 'photos'>> {
  const photos = sentPhotos(data, change === 'close' ? CLOSING_PHOTOS_MAX : 0);
  if (!photos.ok) return photos;
  const mark = change === 'note' ? markOf(data) : NO_MARK;
  if (!mark.ok) return mark;
  const note = optional(data, 'note', change === 'note' ? ISSUE_NOTE_MAX : NOTE_MAX);
  const problem = changeProblem(change, note, photos.value.length, mark.value);
  if (problem) return { ok: false, message: problem };
  return { ok: true, value: { note, mark: mark.value, photos: photos.value } };
}

/**
 * A change of state, or a note, from its form: which incidencia, what is added, and what that
 * needs. A note keeps its blocks, one a line (note-blocks.ts), runs longer than a reason and may
 * carry a mark on one of the photos.
 */
export function parseChange(data: FormData, now = new Date()): Parsed<ChangeInput> {
  const issueId = field(data, 'issueId').toLowerCase();
  const change = choice(field(data, 'change'), CHANGES);
  if (!UUID.test(issueId) || !change) {
    return { ok: false, message: 'Esa incidencia no es de esta obra.' };
  }
  const content = contentOf(data, change);
  if (!content.ok) return content;
  const stamp = stampOf(data, 'eventId', now);
  if (!stamp.ok) return stamp;
  return { ok: true, value: { ...stamp.value, issueId, change, ...content.value } };
}
