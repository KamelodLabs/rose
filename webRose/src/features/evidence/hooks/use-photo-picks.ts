'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { makeMini } from '../lib/device-record';
import { photoType } from '../model/issue';

/** A photo picked for a record: the file, a preview in the page and its small copy once made. */
export type PhotoPick = { id: string; file: File; url: string; mini: Blob | null; ready: boolean };

export type PhotoPicks = {
  picks: PhotoPick[];
  /** Takes the images among `files`, up to the limit; says how many it took. */
  add: (files: readonly File[]) => number;
  remove: (id: string) => void;
  clear: () => void;
};

let picked = 0;

/** The file as a photo, typed where the browser left it untyped (HEIC); `null` if not a photo. */
function asPhoto(file: File): File | null {
  const type = photoType(file.name, file.type);
  if (!type) return null;
  return type === file.type
    ? file
    : new File([file], file.name, { type, lastModified: file.lastModified });
}

/**
 * The photos picked for a report or a closing, at most `max`: each previewed from the device and
 * given a small copy for the lists, made on the device while the rest is filled in.
 */
export function usePhotoPicks(max: number): PhotoPicks {
  const [picks, setPicks] = useState<PhotoPick[]>([]);
  // The list as it is now, for picks made before React renders the last ones.
  const stored = useRef<PhotoPick[]>([]);

  const actions = useMemo(() => {
    const commit = (next: PhotoPick[]) => {
      stored.current = next;
      setPicks(next);
    };
    const settle = (id: string, mini: Blob | null) =>
      commit(
        stored.current.map((pick) => (pick.id === id ? { ...pick, mini, ready: true } : pick)),
      );
    return {
      add(files: readonly File[]): number {
        const room = Math.max(0, max - stored.current.length);
        const taken = files
          .map(asPhoto)
          .filter((file) => file !== null)
          .slice(0, room)
          .map((file) => {
            picked += 1;
            return {
              id: `foto-${picked}`,
              file,
              url: URL.createObjectURL(file),
              mini: null,
              ready: false,
            };
          });
        if (taken.length === 0) return 0;
        commit([...stored.current, ...taken]);
        for (const pick of taken) void makeMini(pick.file).then((mini) => settle(pick.id, mini));
        return taken.length;
      },
      remove(id: string) {
        const gone = stored.current.find((pick) => pick.id === id);
        if (gone) URL.revokeObjectURL(gone.url);
        commit(stored.current.filter((pick) => pick.id !== id));
      },
      clear() {
        for (const pick of stored.current) URL.revokeObjectURL(pick.url);
        commit([]);
      },
    };
  }, [max]);

  useEffect(
    () => () => {
      for (const pick of stored.current) URL.revokeObjectURL(pick.url);
    },
    [],
  );

  return useMemo(() => ({ picks, ...actions }), [picks, actions]);
}

/** Adds the photos to the form's data, each with its small copy (empty if none) and its date. */
export function appendPhotos(data: FormData, picks: readonly PhotoPick[]): void {
  for (const pick of picks) {
    data.append('photo', pick.file);
    data.append('mini', pick.mini ?? new Blob([]), 'mini.jpg');
    data.append('photoModifiedAt', String(pick.file.lastModified));
  }
}
