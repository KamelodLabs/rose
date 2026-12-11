'use client';

import Image from 'next/image';
import { useId, useRef, useState, type CSSProperties } from 'react';
import { Icon } from '@/shared/ui/icon';
import type { PhotoPick } from '../hooks/use-photo-picks';

/** The photo in view, large and whole over a blur of itself; a photo the browser cannot show keeps its place. */
function Lead({ pick, onRemove }: { pick: PhotoPick; onRemove: (id: string) => void }) {
  const [broken, setBroken] = useState(false);
  return (
    <figure className="photo-stage__view">
      {broken ? (
        <span className="photo-stage__none">
          <Icon name="image" size={28} />
          <span className="max-w-[24ch] truncate">{pick.file.name}</span>
        </span>
      ) : (
        <>
          <Image
            src={pick.url}
            alt=""
            aria-hidden="true"
            fill
            unoptimized
            sizes="40vw"
            className="photo-stage__backdrop"
          />
          <Image
            src={pick.url}
            alt={pick.file.name}
            fill
            unoptimized
            sizes="(min-width: 64rem) 40vw, 100vw"
            className="photo-stage__photo"
            onError={() => setBroken(true)}
          />
        </>
      )}
      <button
        type="button"
        aria-label={`Quitar ${pick.file.name}`}
        className="photo-stage__remove"
        onClick={() => onRemove(pick.id)}
      >
        <Icon name="x" size={14} />
        <span>Quitar</span>
      </button>
    </figure>
  );
}

type ThumbProps = { pick: PhotoPick; order: number; shown: boolean; onShow: () => void };

/** A photo of the strip: a press puts it in view; its grain runs while its small copy is made. */
function Thumb({ pick, order, shown, onShow }: ThumbProps) {
  const [broken, setBroken] = useState(false);
  return (
    <li
      className="photo-stage__thumb"
      data-ready={pick.ready ? '' : undefined}
      style={{ '--i': order } as CSSProperties}
    >
      <button
        type="button"
        aria-label={`Ver ${pick.file.name}`}
        aria-pressed={shown}
        onClick={onShow}
      >
        {broken ? (
          <Icon name="image" size={16} />
        ) : (
          <Image
            src={pick.url}
            alt=""
            fill
            unoptimized
            sizes="56px"
            className="object-cover"
            onError={() => setBroken(true)}
          />
        )}
      </button>
    </li>
  );
}

type PhotoStageProps = {
  picks: readonly PhotoPick[];
  max: number;
  /** Photos are being dragged over the page: the stage says it takes them. */
  dragging: boolean;
  onFiles: (files: File[]) => void;
  onRemove: (id: string) => void;
  /** The key that pastes with V: `⌘` or `Ctrl`. */
  modifier: string;
};

/**
 * The report's photos, the evidence, large: the one in view whole over a blur of itself, developing
 * out of grain as it comes, and the strip of all of them under it, the newest in view, with a
 * camera at its end to add more. Empty, the whole stage is the place to drop, paste or choose them.
 */
export function PhotoStage({ picks, max, dragging, onFiles, onRemove, modifier }: PhotoStageProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  // The photo pressed in the strip, while no other photo comes or goes; else the newest.
  const [chosen, setChosen] = useState<{ id: string; count: number } | null>(null);
  const lead =
    (chosen?.count === picks.length ? picks.find((pick) => pick.id === chosen.id) : undefined) ??
    picks.at(-1);
  const choose = () => input.current?.click();
  return (
    <div
      role="group"
      aria-labelledby={`${id}-label`}
      className="photo-stage"
      data-drag={dragging ? '' : undefined}
    >
      <div className="photo-stage__head">
        <span id={`${id}-label`} className="choice__label">
          Fotos
        </span>
        {picks.length > 0 ? (
          <span key={picks.length} className="odometer numeric text-[11px] text-muted">
            {picks.length} de {max}
          </span>
        ) : null}
      </div>
      {lead ? (
        <Lead key={lead.id} pick={lead} onRemove={onRemove} />
      ) : (
        <button type="button" className="photo-stage__drop" onClick={choose}>
          <Icon name="camera" size={28} play={dragging} />
          <span className="photo-stage__call">
            {dragging ? 'Suéltalas para agregarlas' : 'Agrega fotos de la incidencia'}
          </span>
          <span className="photo-stage__how">
            Hasta {max}
            <span className="keys-only"> · arrástralas aquí o pégalas ({modifier} V)</span>
          </span>
        </button>
      )}
      {lead ? (
        <ul className="photo-stage__strip">
          {picks.map((pick, order) => (
            <Thumb
              key={pick.id}
              pick={pick}
              order={order}
              shown={pick.id === lead.id}
              onShow={() => setChosen({ id: pick.id, count: picks.length })}
            />
          ))}
          {picks.length < max ? (
            <li className="photo-stage__slot">
              <button
                type="button"
                aria-label="Agregar fotos"
                className="photo-stage__add"
                onClick={choose}
              >
                <Icon name="camera" size={18} />
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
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
  );
}
