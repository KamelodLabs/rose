import type { Issue, IssueEvent, IssuePhoto } from '../model/issue';

/** A photo of the evidence, as the list reads it. */
export function samplePhoto(id: string, name = 'grieta.jpg'): IssuePhoto {
  return {
    id,
    name,
    type: 'image/jpeg',
    size: 2_400_000,
    sha256: 'a'.repeat(64),
    takenAt: '2026-12-10T09:41:22',
    takenWhere: { latitude: 21.0213, longitude: -89.62371 },
    hasMini: true,
  };
}

/** A record of an incidencia's history. */
export function sampleEvent(
  kind: IssueEvent['kind'],
  capturedAt: string,
  extra: Partial<IssueEvent> = {},
): IssueEvent {
  return {
    id: `${kind}-${capturedAt}`,
    kind,
    note: null,
    device: 'iPhone · Safari',
    fix: { latitude: 21.0213, longitude: -89.62371, accuracy: 12 },
    capturedAt,
    receivedAt: capturedAt,
    photos: [],
    mark: null,
    ...extra,
  };
}

/** An incidencia reported at `reportedAt`, open unless more records follow. */
export function sampleIssue(number: number, extra: Partial<Issue> = {}): Issue {
  const reported = sampleEvent(
    'reported',
    `2026-12-10T15:${String(number).padStart(2, '0')}:00.000Z`,
    {
      photos: [samplePhoto(`00000000-0000-4000-8000-00000000000${number}`)],
    },
  );
  return {
    id: `00000000-0000-4000-8000-0000000000${String(number).padStart(2, '0')}`,
    number,
    title: `Grieta ${number}`,
    place: 'Nivel 3, eje C-4',
    kind: 'quality',
    priority: 'normal',
    activity: null,
    assignee: null,
    dueOn: null,
    status: 'open',
    events: [reported],
    ...extra,
  };
}
