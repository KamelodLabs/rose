import type { IssuePhoto } from '../model/issue';

/** Where a photo of the evidence is served: whole, or its small copy for lists and thumbnails. */
export function photoUrl(photo: Pick<IssuePhoto, 'id' | 'hasMini'>, mini = false): string {
  return `/evidencia/foto/${photo.id}${mini && photo.hasMini ? '?mini=1' : ''}`;
}
