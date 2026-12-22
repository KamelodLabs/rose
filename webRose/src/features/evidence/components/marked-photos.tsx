'use client';

import Image from 'next/image';
import { useRef, useState, type CSSProperties } from 'react';
import { Icon } from '@/shared/ui/icon';
import { photoUrl } from '../lib/photo-url';
import { marksOf, photosOf, type Issue, type MarkedNote } from '../model/issue';
import { plural } from './issue-parts';
import { useInspect } from './photo-inspector';
import { MarkLayer } from './photo-marks';

/**
 * The detail's photos (issue-panel.tsx): the one in view large and whole, in its own shape, over a
 * blur of itself, with the marks left on it (DEC-035) drawing themselves and their numbered pins;
 * under it the strip of every photo of the incidencia, a lens sliding to the one in view and a
 * grain on those that carry marks. A press on the photo opens the inspector out of it; Señalar
 * opens it with the brush in hand; a pin brings its note into view in the thread.
 */

/** A photo's shape before its copy loads, if none of its marks says it: a camera's 4:3. */
const SHAPE = 4 / 3;

type StripProps = {
  issue: Issue;
  at: number;
  marks: readonly MarkedNote[];
  onPick: (index: number) => void;
};

function Strip({ issue, at, marks, onPick }: StripProps) {
  const photos = photosOf(issue);
  return (
    <ol aria-label="Fotos" className="shots__strip" style={{ '--at': at } as CSSProperties}>
      <span aria-hidden="true" className="shots__lens" />
      {photos.map((photo, index) => {
        const count = marks.filter((marked) => marked.mark.photoId === photo.id).length;
        return (
          <li key={photo.id} style={{ '--i': index } as CSSProperties}>
            <button
              type="button"
              aria-label={`Foto ${index + 1} de ${photos.length}${count ? `, ${plural(count, 'marca', 'marcas')}` : ''}`}
              aria-current={index === at ? 'true' : undefined}
              onClick={() => onPick(index)}
              className="shots__thumb"
            >
              <Image src={photoUrl(photo, true)} alt="" fill unoptimized sizes="64px" />
              {count > 0 ? <span aria-hidden="true" className="shots__marked" /> : null}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

type MarkedPhotosProps = {
  issue: Issue;
  /** A pin pressed: its note, to bring into view. */
  onPin: (marked: MarkedNote) => void;
};

export function MarkedPhotos({ issue, onPin }: MarkedPhotosProps) {
  const inspect = useInspect();
  const view = useRef<HTMLButtonElement>(null);
  const [at, setAt] = useState(0);
  const [shapes, setShapes] = useState<Record<string, number>>({});
  const photos = photosOf(issue);
  const marks = marksOf(issue);
  const photo = photos[Math.min(at, photos.length - 1)];
  if (!photo) return null;
  const here = marks.filter((marked) => marked.mark.photoId === photo.id);
  const aspect = shapes[photo.id] ?? here[0]?.mark.aspect ?? SHAPE;
  return (
    <section aria-label="Fotos de la incidencia" className="shots">
      <div className="shots__stage">
        <div key={`ambient-${photo.id}`} aria-hidden="true" className="shots__ambient">
          <Image src={photoUrl(photo, true)} alt="" fill unoptimized sizes="40vw" />
        </div>
        <div
          key={photo.id}
          className="shots__frame"
          style={{ '--aspect': aspect } as CSSProperties}
        >
          <button
            ref={view}
            type="button"
            data-photo={photo.id}
            aria-label={`Ver ${photo.name} en grande`}
            onClick={(event) => inspect(issue, photo.id, event.currentTarget)}
            className="shots__photo"
          >
            <Image
              src={photoUrl(photo, true)}
              alt=""
              fill
              unoptimized
              loading="eager"
              sizes="640px"
              onLoad={(event) => {
                const { naturalWidth, naturalHeight } = event.currentTarget;
                if (naturalWidth > 0 && naturalHeight > 0) {
                  setShapes((now) => ({ ...now, [photo.id]: naturalWidth / naturalHeight }));
                }
              }}
            />
            <Image
              src={photoUrl(photo)}
              alt={photo.name}
              fill
              unoptimized
              sizes="640px"
              className="shots__whole"
            />
          </button>
          {here.length > 0 ? (
            <MarkLayer marks={here} aspect={aspect} fit="fill" pins={onPin} />
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => inspect(issue, photo.id, view.current, { marking: true })}
          className="shots__brush"
        >
          <Icon name="brush" size={16} />
          Señalar
        </button>
      </div>
      {photos.length > 1 ? <Strip issue={issue} at={at} marks={marks} onPick={setAt} /> : null}
    </section>
  );
}
