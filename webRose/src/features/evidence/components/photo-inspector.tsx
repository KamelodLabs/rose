'use client';

import Image from 'next/image';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { stillMotion } from '@/shared/lib/motion';
import { Icon } from '@/shared/ui/icon';
import { boxInView, containBox, fly, restPose, thumbPose, type Box } from '../lib/inspector-flight';
import { photoUrl } from '../lib/photo-url';
import { formatBytes, formatMadeOn, formatMoment, formatPlace } from '../model/format';
import {
  eventLabel,
  issueCode,
  type Issue,
  type IssueEvent,
  type IssuePhoto,
} from '../model/issue';

/**
 * The inspector of an incidencia's photos (DESIGN.md 4.5): the photo pressed grows out of its
 * thumbnail into the whole screen, each photo after it slides in from the side it comes from and
 * develops out of Glacial grain, a lens slides along the strip under the one in view, and its data
 * (file, when and where it was taken, the record it came in, its SHA-256) opens beside it on its
 * button or `i`, folded at first so the photo comes first. A click on the photo goes near the place
 * clicked, a click off it or Esc closes it back into its thumbnail.
 */

/** A photo of the incidencia as the inspector shows it, with the record it came in. */
type Shot = { photo: IssuePhoto; record: IssueEvent };

type Opening = { issue: Issue; shots: Shot[]; start: number; from: HTMLElement | null };

type Inspect = (issue: Issue, photoId: string, from: HTMLElement | null) => void;

const InspectContext = createContext<Inspect>(() => undefined);

/** Opens the inspector on a photo of an incidencia, out of the element that shows it. */
export function useInspect(): Inspect {
  return use(InspectContext);
}

/** Every photo of the incidencia in the order of its history: the report's, then each change's. */
function shotsOf(issue: Issue): Shot[] {
  return issue.events.flatMap((record) => record.photos.map((photo) => ({ photo, record })));
}

/** Gives the list of incidencias its inspector. */
export function PhotoInspectorProvider({
  today,
  children,
}: {
  today: string;
  children: ReactNode;
}) {
  const [opening, setOpening] = useState<Opening | null>(null);
  const inspect = useCallback<Inspect>((issue, photoId, from) => {
    const shots = shotsOf(issue);
    const start = shots.findIndex((shot) => shot.photo.id === photoId);
    if (start >= 0) setOpening({ issue, shots, start, from });
  }, []);
  return (
    <InspectContext value={inspect}>
      {children}
      {opening ? (
        <PhotoInspector {...opening} today={today} onClosed={() => setOpening(null)} />
      ) : null}
    </InspectContext>
  );
}

/** A thumbnail of this photo on the page, in view: where a closing flies back to. */
function thumbOf(photoId: string, from: HTMLElement | null): HTMLElement | null {
  if (from?.dataset.photo === photoId && boxInView(from)) return from;
  const all = document.querySelectorAll<HTMLElement>(`[data-photo="${photoId}"]`);
  return [...all].find((element) => boxInView(element) !== null) ?? null;
}

/** A flight between a thumbnail and the stage: the photo's place on each, and the thumbnail's corners. */
type Plan = { whole: Box; thumb: Box; radius: number };

/** The flight between a thumbnail and the stage, if both are in view and the thumbnail has loaded. */
function planFlight(stage: HTMLElement | null, thumb: HTMLElement | null): Plan | null {
  const picture = thumb?.querySelector('img');
  const frame = boxInView(stage);
  const box = boxInView(thumb);
  if (!thumb || !picture?.naturalWidth || !frame || !box) return null;
  return {
    whole: containBox(frame, picture.naturalWidth / picture.naturalHeight),
    thumb: box,
    radius: Number.parseFloat(getComputedStyle(thumb).borderTopLeftRadius) || 10,
  };
}

/** Flies the flyer, the photo whole, out of the thumbnail onto the stage, or `back`. */
function runFlight(flyer: HTMLElement, plan: Plan, back: boolean): Promise<void> {
  const { whole } = plan;
  flyer.style.left = `${whole.x}px`;
  flyer.style.top = `${whole.y}px`;
  flyer.style.width = `${whole.width}px`;
  flyer.style.height = `${whole.height}px`;
  const out = thumbPose(whole, plan.thumb, plan.radius);
  const rest = restPose(6);
  return back ? fly(flyer, rest, out, 380) : fly(flyer, out, rest, 480);
}

/** Opening and closing: flying out of the thumbnail, open, flying back, or fading where it cannot. */
type Phase = 'flying' | 'open' | 'closing' | 'leaving';
type View = { index: number; previous: number | null; step: number };

/** The record a photo came in, as its caption says it: `Reportada · Hoy, 22:40`. */
function recordText(record: IssueEvent, today: string): string {
  return `${eventLabel[record.kind]} · ${formatMoment(record.capturedAt, today)}`;
}

type PhotoProps = {
  shot: Shot;
  motion: 'first' | 'in' | 'out';
  dir: 'next' | 'previous';
  zoom?: { x: number; y: number } | null;
  onPointerDown?: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp?: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove?: (event: PointerEvent<HTMLElement>) => void;
};

/**
 * A photo on the stage: its small copy at once, then the whole one developing over it out of a
 * blur and Glacial grain once it has loaded. A format the browser cannot show keeps the copy.
 */
function StagePhoto({ shot, motion, dir, zoom = null, ...pointer }: PhotoProps) {
  const [sharp, setSharp] = useState(false);
  const { photo } = shot;
  return (
    <figure
      className="inspector__photo"
      data-motion={motion}
      data-dir={dir}
      data-zoom={zoom ? '' : undefined}
      style={zoom ? ({ '--zx': `${zoom.x}%`, '--zy': `${zoom.y}%` } as CSSProperties) : undefined}
      aria-hidden={motion === 'out' ? true : undefined}
      {...pointer}
    >
      <Image
        src={photoUrl(photo, true)}
        alt=""
        fill
        unoptimized
        loading="eager"
        sizes="100vw"
        data-base=""
        className="inspector__img"
      />
      <Image
        src={photoUrl(photo)}
        alt={motion === 'out' ? '' : photo.name}
        fill
        unoptimized
        loading="eager"
        sizes="100vw"
        data-sharp={sharp ? '' : undefined}
        className="inspector__img inspector__img--whole"
        onLoad={() => setSharp(true)}
      />
    </figure>
  );
}

/** One line of a photo's data; its value slides in each time the photo changes. */
function Datum({ term, children, mono }: { term: string; children: ReactNode; mono?: boolean }) {
  return (
    <div className="inspector__datum">
      <dt>{term}</dt>
      <dd className={mono ? 'odometer font-mono break-all' : 'odometer'}>{children}</dd>
    </div>
  );
}

/** What the photo in view is, for whoever checks the evidence. */
function PhotoInfo({ shot, today, open }: { shot: Shot; today: string; open: boolean }) {
  const { photo, record } = shot;
  const taken = photo.takenAt ? formatMoment(photo.takenAt, today) : 'Sin fecha en la foto';
  return (
    <aside
      className="inspector__info"
      data-open={open ? '' : undefined}
      aria-label="Datos de la foto"
    >
      <dl key={photo.id} className="inspector__data">
        <Datum term="Archivo">
          {photo.name} · {formatBytes(photo.size)}
        </Datum>
        <Datum term="Tomada">
          {taken}
          {photo.takenWhere ? ` en ${formatPlace(photo.takenWhere)}` : ''}
        </Datum>
        <Datum term="Llegó con">{recordText(record, today)}</Datum>
        <Datum term="Desde">{formatMadeOn(record)}</Datum>
        <Datum term="Recibida">{formatMoment(record.receivedAt, today)}</Datum>
        <Datum term="SHA-256" mono>
          {photo.sha256}
        </Datum>
      </dl>
    </aside>
  );
}

type StripProps = { shots: Shot[]; index: number; onPick: (index: number) => void };

/** The incidencia's photos in a row; a lens slides under the one in view. */
function Strip({ shots, index, onPick }: StripProps) {
  const strip = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const current = strip.current?.querySelector('[aria-current]');
    current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [index]);
  return (
    <ol
      ref={strip}
      aria-label="Fotos de la incidencia"
      className="inspector__strip"
      style={{ '--at': index } as CSSProperties}
    >
      <span aria-hidden="true" className="inspector__lens" />
      {shots.map((shot, at) => (
        <li key={shot.photo.id} style={{ '--i': at } as CSSProperties}>
          <button
            type="button"
            aria-label={`Foto ${at + 1} de ${shots.length}: ${shot.photo.name}`}
            aria-current={at === index ? 'true' : undefined}
            onClick={() => onPick(at)}
            className="inspector__thumb"
          >
            <Image src={photoUrl(shot.photo, true)} alt="" fill unoptimized sizes="56px" />
          </button>
        </li>
      ))}
    </ol>
  );
}

/** The point pressed on a photo, in percent of its box, and whether it fell on the picture. */
function pointOn(event: PointerEvent<HTMLElement>) {
  const box = event.currentTarget.getBoundingClientRect();
  const picture = event.currentTarget.querySelector('img');
  const ratio = picture?.naturalWidth ? picture.naturalWidth / picture.naturalHeight : 0;
  const whole = containBox(
    { x: box.left, y: box.top, width: box.width, height: box.height },
    ratio,
  );
  const inside =
    event.clientX >= whole.x &&
    event.clientX <= whole.x + whole.width &&
    event.clientY >= whole.y &&
    event.clientY <= whole.y + whole.height;
  const x = ((event.clientX - box.left) / box.width) * 100;
  const y = ((event.clientY - box.top) / box.height) * 100;
  return { x, y, inside };
}

/** Its flights in and out: in once it opens, out when it closes; `close` starts the way out. */
function useFlights(from: HTMLElement | null, onClosed: () => void) {
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const [phase, setPhase] = useState<Phase>(() => (stillMotion() ? 'open' : 'flying'));

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (typeof element.showModal === 'function') element.showModal();
    else element.setAttribute('open', '');
    if (stillMotion()) return;
    const plan = planFlight(stage.current, from);
    const landed =
      plan && flyer.current ? runFlight(flyer.current, plan, false) : Promise.resolve();
    void landed.then(() => {
      if (!closing.current) setPhase('open');
    });
  }, [from]);

  const close = (photoId: string) => {
    if (closing.current) return;
    closing.current = true;
    const still = stillMotion();
    const plan = still ? null : planFlight(stage.current, thumbOf(photoId, from));
    setPhase(plan ? 'closing' : 'leaving');
    const finish = () => {
      dialog.current?.close?.();
      onClosed();
      from?.focus({ preventScroll: true });
    };
    if (plan && flyer.current) void runFlight(flyer.current, plan, true).then(finish);
    else window.setTimeout(finish, still ? 0 : 220);
  };
  return { dialog, stage, flyer, phase, close };
}

type HeadProps = {
  issue: Issue;
  shot: Shot;
  index: number;
  count: number;
  today: string;
  info: boolean;
  onInfo: () => void;
  onClose: () => void;
};

/** What is in view and the inspector's tools: its data, the original to download, closing. */
function InspectorHead({ issue, shot, index, count, today, info, onInfo, onClose }: HeadProps) {
  return (
    <header className="inspector__head">
      <div className="min-w-0">
        <p className="inspector__title">
          <span className="numeric font-mono text-[11px] text-muted">
            {issueCode(issue.number)}
          </span>{' '}
          {issue.title}
        </p>
        <p key={shot.photo.id} className="inspector__caption odometer">
          {recordText(shot.record, today)}
        </p>
      </div>
      <p className="inspector__count numeric" aria-live="polite">
        <span key={index} className="odometer inline-block">
          {index + 1}
        </span>{' '}
        de {count}
      </p>
      <div className="inspector__tools">
        <button
          type="button"
          aria-label="Datos de la foto"
          aria-pressed={info}
          onClick={onInfo}
          className="inspector__tool"
        >
          <Icon name="info" size={18} />
        </button>
        <a
          href={photoUrl(shot.photo)}
          download={shot.photo.name}
          aria-label={`Descargar ${shot.photo.name}`}
          className="inspector__tool"
        >
          <Icon name="download" size={18} />
        </a>
        <button
          type="button"
          aria-label="Cerrar fotos"
          onClick={onClose}
          className="inspector__tool"
        >
          <Icon name="x" size={18} />
        </button>
      </div>
    </header>
  );
}

type StageProps = {
  stage: RefObject<HTMLDivElement | null>;
  shots: Shot[];
  view: View;
  zoom: { x: number; y: number } | null;
  onGo: (index: number) => void;
  /** A press on the photo that did not move: on the picture it goes near, off it it closes. */
  onPress: (point: ReturnType<typeof pointOn>) => void;
};

/**
 * The photo in view over a blur of itself, the one it replaces leaving to the other side; a swipe
 * goes to the next or the one before, and while it is near, the pointer moves round it.
 */
function InspectorStage({ stage, shots, view, zoom, onGo, onPress }: StageProps) {
  const press = useRef<{ x: number; y: number } | null>(null);
  const shot = shots[view.index] ?? shots[0]!;
  const previous = view.previous === null ? null : (shots[view.previous] ?? null);
  const dir = (view.previous ?? -1) > view.index ? 'previous' : 'next';
  const release = (event: PointerEvent<HTMLElement>) => {
    const down = press.current;
    press.current = null;
    if (!down) return;
    const dx = event.clientX - down.x;
    const dy = event.clientY - down.y;
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) onPress(pointOn(event));
    else if (!zoom && Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      onGo(view.index + (dx < 0 ? 1 : -1));
    }
  };
  const pan = (event: PointerEvent<HTMLElement>) => {
    if (!zoom) return;
    const point = pointOn(event);
    event.currentTarget.style.setProperty('--zx', `${point.x}%`);
    event.currentTarget.style.setProperty('--zy', `${point.y}%`);
  };
  return (
    <div ref={stage} className="inspector__stage" data-zoom={zoom ? '' : undefined}>
      <div key={shot.photo.id} aria-hidden="true" className="inspector__ambient">
        <Image src={photoUrl(shot.photo, true)} alt="" fill unoptimized sizes="40vw" />
      </div>
      {previous ? (
        <StagePhoto key={`out-${view.step}`} shot={previous} motion="out" dir={dir} />
      ) : null}
      <StagePhoto
        key={`in-${view.step}`}
        shot={shot}
        motion={view.step === 0 ? 'first' : 'in'}
        dir={dir}
        zoom={zoom}
        onPointerDown={(event) => {
          press.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerUp={release}
        onPointerMove={pan}
      />
      {shots.length > 1 ? (
        <>
          <StepButton
            side="previous"
            disabled={view.index === 0}
            onClick={() => onGo(view.index - 1)}
          />
          <StepButton
            side="next"
            disabled={view.index === shots.length - 1}
            onClick={() => onGo(view.index + 1)}
          />
        </>
      ) : null}
    </div>
  );
}

type InspectorProps = Opening & { today: string; onClosed: () => void };

function PhotoInspector({ issue, shots, start, from, today, onClosed }: InspectorProps) {
  const { dialog, stage, flyer, phase, close: leave } = useFlights(from, onClosed);
  const [view, setView] = useState<View>({ index: start, previous: null, step: 0 });
  const [info, setInfo] = useState(false);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const shot = shots[view.index] ?? shots[0]!;
  const last = shots.length - 1;
  const go = (to: number) => {
    const index = Math.min(last, Math.max(0, to));
    if (index === view.index) return;
    setZoom(null);
    setView((now) => ({ index, previous: now.index, step: now.step + 1 }));
  };
  const close = () => leave(shot.photo.id);
  const keys: Record<string, () => void> = {
    ArrowRight: () => go(view.index + 1),
    ArrowLeft: () => go(view.index - 1),
    Home: () => go(0),
    End: () => go(last),
    i: () => setInfo((open) => !open),
    z: () => setZoom((near) => (near ? null : { x: 50, y: 50 })),
  };
  return (
    <dialog
      ref={dialog}
      aria-label={`Fotos de ${issueCode(issue.number)}`}
      data-phase={phase}
      className="inspector"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={(event) => {
        const action = keys[event.key];
        if (!action || event.metaKey || event.ctrlKey || event.altKey) return;
        event.preventDefault();
        action();
      }}
    >
      <div className="inspector__frame" data-info={info ? '' : undefined}>
        <InspectorHead
          issue={issue}
          shot={shot}
          index={view.index}
          count={shots.length}
          today={today}
          info={info}
          onInfo={() => setInfo((open) => !open)}
          onClose={close}
        />
        <InspectorStage
          stage={stage}
          shots={shots}
          view={view}
          zoom={zoom}
          onGo={go}
          onPress={(point) => {
            if (!point.inside) close();
            else setZoom((near) => (near ? null : { x: point.x, y: point.y }));
          }}
        />
        <PhotoInfo shot={shot} today={today} open={info} />
        {shots.length > 1 ? <Strip shots={shots} index={view.index} onPick={go} /> : null}
      </div>
      <Flyer flyer={flyer} photo={shot.photo} />
    </dialog>
  );
}

function StepButton({
  side,
  disabled,
  onClick,
}: {
  side: 'previous' | 'next';
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={side === 'next' ? 'Foto siguiente' : 'Foto anterior'}
      disabled={disabled}
      onClick={onClick}
      data-side={side}
      className="inspector__step"
    >
      <Icon name={side === 'next' ? 'chevron-right' : 'chevron-left'} size={20} />
    </button>
  );
}

/** The photo in flight between its thumbnail and the stage, shown only while it flies. */
function Flyer({ flyer, photo }: { flyer: RefObject<HTMLDivElement | null>; photo: IssuePhoto }) {
  return (
    <div ref={flyer} aria-hidden="true" className="inspector__flyer">
      <Image src={photoUrl(photo, true)} alt="" fill unoptimized loading="eager" sizes="100vw" />
    </div>
  );
}
