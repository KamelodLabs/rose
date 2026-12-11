'use client';

import Image from 'next/image';
import { useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Icon } from '@/shared/ui/icon';
import type { PhotoPick } from '../hooks/use-photo-picks';

type PhotoThumbProps = { pick: PhotoPick; order: number; onRemove: (id: string) => void };

/** A photo picked, landing in the roll; a photo the browser cannot show (HEIC) keeps its place. */
function PhotoThumb({ pick, order, onRemove }: PhotoThumbProps) {
  const [broken, setBroken] = useState(false);
  return (
    <li
      className="photo-roll__item"
      data-ready={pick.ready ? '' : undefined}
      style={{ '--i': order } as CSSProperties}
    >
      {broken ? (
        <span className="photo-roll__none" title={pick.file.name}>
          <Icon name="image" size={18} />
        </span>
      ) : (
        <Image
          src={pick.url}
          alt={pick.file.name}
          fill
          unoptimized
          sizes="72px"
          className="object-cover"
          onError={() => setBroken(true)}
        />
      )}
      <button
        type="button"
        aria-label={`Quitar ${pick.file.name}`}
        className="photo-roll__remove"
        onClick={() => onRemove(pick.id)}
      >
        <Icon name="x" size={12} />
      </button>
    </li>
  );
}

type PhotoFieldProps = {
  label: string;
  picks: readonly PhotoPick[];
  max: number;
  onFiles: (files: File[]) => void;
  onRemove: (id: string) => void;
  /** One line under the roll: how many, and the faster ways in. */
  hint: ReactNode;
};

/**
 * The photos of a record, its roll: each picked one lands in it with its preview, and the tile at
 * its end, a camera whose shutter blinks, picks more (on a phone, from the camera or the gallery).
 * Empty, that tile spans the roll, the place to drop them.
 */
export function PhotoField({ label, picks, max, onFiles, onRemove, hint }: PhotoFieldProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div role="group" aria-labelledby={`${id}-label`} className="photo-field space-y-2">
      <span id={`${id}-label`} className="choice__label block">
        {label}
      </span>
      <div>
        <ul className="photo-roll">
          {picks.map((pick, index) => (
            <PhotoThumb key={pick.id} pick={pick} order={index} onRemove={onRemove} />
          ))}
          {picks.length < max ? (
            <li className="photo-roll__slot" data-empty={picks.length === 0 ? '' : undefined}>
              <button
                type="button"
                data-empty={picks.length === 0 ? '' : undefined}
                className="photo-roll__add"
                onClick={() => input.current?.click()}
              >
                <Icon name="camera" size={20} />
                <span>{picks.length === 0 ? 'Elegir fotos' : 'Agregar'}</span>
              </button>
            </li>
          ) : null}
        </ul>
        <input
          ref={input}
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          hidden
          onChange={(event) => {
            onFiles([...(event.target.files ?? [])]);
            event.target.value = '';
          }}
        />
      </div>
      <p className="text-[11px] text-muted">{hint}</p>
    </div>
  );
}
