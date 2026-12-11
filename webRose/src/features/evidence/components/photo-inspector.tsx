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
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { stillMotion } from '@/shared/lib/motion';
import { Icon } from '@/shared/ui/icon';
import { useMarking, type InspectIntent, type Marking } from '../hooks/use-marking';
import { typing } from '../hooks/use-page-shortcuts';
import {
  boxInView,
  containBox,
  cropIn,
  cropPose,
  fly,
  restPose,
  thumbPose,
  type Box,
} from '../lib/inspector-flight';
import { photoUrl } from '../lib/photo-url';
import { formatBytes, formatMadeOn, formatMoment, formatPlace } from '../model/format';
import {
  eventLabel,
  issueCode,
  marksOf,
  type Issue,
  type IssueEvent,
  type IssuePhoto,
  type MarkedNote,
  type ReportAction,
} from '../model/issue';
import type { MarkBox } from '../model/photo-mark';
import { MarkingPanel, StageMarks } from './inspector-marks';

/**
 * The inspector of an incidencia's photos (DESIGN.md 4.5): the photo pressed grows out of its
 * thumbnail (or a note's crop round its mark) into the whole screen, each photo after it slides in
 * from the side it comes from and develops out of Glacial grain, a lens slides along the strip under
 * the one in view, and its data (file, when and where it was taken, the record it came in, its
 * SHA-256) opens beside it on its button or `i`, folded at first so the photo comes first. The marks
 * left on the photo draw themselves over it with their numbered pins (`m` hides them); the brush
 * (`b`) draws a new one and leaves its note (DEC-035). A click on the photo goes near the place
 * clicked, a click off it or Esc closes it back into its thumbnail.
 */

/** A photo of the incidencia as the inspector shows it, with the record it came in. */
type Shot = { photo: IssuePhoto; record: IssueEvent };

type Opening = {
  issueId: string;
  start: number;
  from: HTMLElement | null;
  intent: InspectIntent | undefined;
};

type Inspect = (
  issue: Issue,
  photoId: string,
  from: HTMLElement | null,
  intent?: InspectIntent,
) => void;

const InspectContext = createContext<Inspect>(() => undefined);

/** Opens the inspector on a photo of an incidencia, out of the element that shows it. */
export function useInspect(): Inspect {
  return use(InspectContext);
}

/** Every photo of the incidencia in the order of its history: the report's, then each change's. */
function shotsOf(issue: Issue): Shot[] {
  return issue.events.flatMap((record) => record.photos.map((photo) => ({ photo, record })));
}

type ProviderProps = {
  /** The obra's incidencias as the page has them now, so a note just saved shows its mark. */
  issues: readonly Issue[];
  today: string;
  change: ReportAction;
  children: ReactNode;
};

/** Gives Evidencia's page its inspector, for the list and the detail alike. */
export function PhotoInspectorProvider({ issues, today, change, children }: ProviderProps) {
  const [opening, setOpening] = useState<Opening | null>(null);
  const inspect = useCallback<Inspect>((issue, photoId, from, intent) => {
    const start = shotsOf(issue).findIndex((shot) => shot.photo.id === photoId);
    if (start >= 0) setOpening({ issueId: issue.id, start, from, intent });
  }, []);
  const issue = opening ? issues.find((each) => each.id === opening.issueId) : undefined;
  return (
    <InspectContext value={inspect}>
      {children}
      {opening && issue ? (
        <PhotoInspector
          issue={issue}
          start={opening.start}
          from={opening.from}
          intent={opening.intent}
          today={today}
          change={change}
          onClosed={() => setOpening(null)}
        />
      ) : null}
    </InspectContext>
  );
}

/** The elements that show this photo inside `root`, the first in view. */
function shownIn(root: ParentNode, photoId: string): HTMLElement | undefined {
  const all = root.querySelectorAll<HTMLElement>(`[data-photo="${photoId}"]`);
  return [...all].find((element) => boxInView(element) !== null);
}

/**
 * A thumbnail of this photo on the page, in view: where a closing flies back to. The one it opened
 * from first, then one near it (in the detail, if it opened from there), then any.
 */
function thumbOf(photoId: string, from: HTMLElement | null): HTMLElement | null {
  if (from?.dataset.photo === photoId && boxInView(from)) return from;
  const scope = from?.closest<HTMLElement>('[data-photo-scope]');
  return (scope ? shownIn(scope, photoId) : undefined) ?? shownIn(document, photoId) ?? null;
}

/**
 * A flight between a thumbnail and the stage: the photo's place on each, the thumbnail's corners
 * and, for a note's thumbnail, the part of the photo it shows.
 */
type Plan = { whole: Box; thumb: Box; radius: number; crop: MarkBox | null };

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
    crop: cropIn(thumb.dataset.crop),
  };
}

/** Flies the flyer, the photo whole, out of the thumbnail onto the stage, or `back`. */
function runFlight(flyer: HTMLElement, plan: Plan, back: boolean): Promise<void> {
  const { whole } = plan;
  flyer.style.left = `${whole.x}px`;
  flyer.style.top = `${whole.y}px`;
  flyer.style.width = `${whole.width}px`;
  flyer.style.height = `${whole.height}px`;
  const out = plan.crop
    ? cropPose(whole, plan.thumb, plan.crop, plan.radius)
    : thumbPose(whole, plan.thumb, plan.radius);
  const rest = restPose(6);
  return back ? fly(flyer, rest, out, 380) : fly(flyer, out, rest, 480);
}

/** Opening and closing: flying out of the thumbnail, open, flying back, or fading where it cannot. */
type Phase = 'flying' | 'open' | 'closing' | 'leaving';
type View = { index: number; previous: number | null; step: number };
/** Where the photo is seen near, in percent of its box, or none. */
type Near = { x: number; y: number } | null;

/** The record a photo came in, as its caption says it: `Reportada · Hoy, 22:40`. */
function recordText(record: IssueEvent, today: string): string {
  return `${eventLabel[record.kind]} · ${formatMoment(record.capturedAt, today)}`;
}

type PhotoProps = {
  shot: Shot;
  motion: 'first' | 'in' | 'out';
  dir: 'next' | 'previous';
  zoom?: Near;
  /** What goes over the photo and moves with it: its marks. */
  overlay?: ReactNode;
  /** Hears the photo's shape, its width over its height, once its copy has loaded. */
  onShape?: (photoId: string, aspect: number) => void;
  onPointerDown?: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp?: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove?: (event: PointerEvent<HTMLElement>) => void;
};

/**
 * A photo on the stage: its small copy at once, then the whole one developing over it out of a
 * blur and Glacial grain once it has loaded, and its marks over both. A format the browser cannot
 * show keeps the copy.
 */
function StagePhoto({ shot, motion, dir, zoom = null, overlay, onShape, ...pointer }: PhotoProps) {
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
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          if (naturalWidth > 0 && naturalHeight > 0)
            onShape?.(photo.id, naturalWidth / naturalHeight);
        }}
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
      {overlay ? <div className="inspector__layer">{overlay}</div> : null}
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

type StripProps = {
  shots: Shot[];
  index: number;
  /** While a mark is drawn on the photo in view, the others wait. */
  locked: boolean;
  onPick: (index: number) => void;
};

/** The incidencia's photos in a row, if it has more than one; a lens slides under the one in view. */
function Strip({ shots, index, locked, onPick }: StripProps) {
  const strip = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const current = strip.current?.querySelector('[aria-current]');
    current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [index]);
  if (shots.length < 2) return null;
  return (
    <ol
      ref={strip}
      aria-label="Fotos de la incidencia"
      className="inspector__strip"
      data-locked={locked ? '' : undefined}
      inert={locked}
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
  pen: Marking;
  /** Whether the incidencia has marks to show or hide. */
  marked: boolean;
  onInfo: () => void;
  onClose: () => void;
};

/**
 * What is in view and the inspector's tools: the brush, the marks shown or hidden, the photo's
 * data, the original to download, closing.
 */
function InspectorHead({ issue, shot, index, count, today, info, pen, marked, ...on }: HeadProps) {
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
          aria-label="Señalar"
          aria-pressed={pen.marking}
          onClick={pen.toggle}
          className="inspector__tool"
          data-tool="brush"
        >
          <Icon name="brush" size={18} />
        </button>
        {marked ? (
          <button
            type="button"
            aria-label="Marcas"
            aria-pressed={pen.shown}
            disabled={pen.marking}
            onClick={pen.toggleShown}
            className="inspector__tool"
          >
            <Icon name="layers" size={18} />
          </button>
        ) : null}
        <button
          type="button"
          aria-label="Datos de la foto"
          aria-pressed={info}
          disabled={pen.marking}
          onClick={on.onInfo}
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
          onClick={on.onClose}
          className="inspector__tool"
        >
          <Icon name="x" size={18} />
        </button>
      </div>
    </header>
  );
}

type PressProps = {
  view: View;
  zoom: Near;
  onGo: (index: number) => void;
  /** A press on the photo that did not move: on the picture it goes near, off it it closes. */
  onPress: (point: ReturnType<typeof pointOn>) => void;
};

/**
 * The photo's pointer: a press that did not move is a press, a swipe goes to the next photo or the
 * one before, and while it is near, the pointer moves round it.
 */
function usePress({ view, zoom, onGo, onPress }: PressProps) {
  const press = useRef<{ x: number; y: number } | null>(null);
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
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      press.current = { x: event.clientX, y: event.clientY };
    },
    onPointerUp: release,
    onPointerMove: pan,
  };
}

/** The photo in view, the one it replaces while it changes, and the side the new one comes from. */
function framesOf(shots: Shot[], view: View) {
  const shot = shots[view.index] ?? shots[0]!;
  const previous = view.previous === null ? null : (shots[view.previous] ?? null);
  const dir: PhotoProps['dir'] = (view.previous ?? -1) > view.index ? 'previous' : 'next';
  return { shot, previous, dir };
}

/** The line over the photo that says it takes strokes, until the first. */
function BrushHint({ pen }: { pen: Marking }) {
  if (!pen.marking || pen.inking) return null;
  return (
    <p aria-hidden="true" className="inspector__hint">
      <Icon name="brush" size={16} play />
      Dibuja sobre la foto lo que quieres señalar
    </p>
  );
}

type StepsProps = { count: number; index: number; held: boolean; onGo: (index: number) => void };

/** The buttons to the photo before and the next, with more than one and none held by the brush. */
function Steps({ count, index, held, onGo }: StepsProps) {
  if (count < 2 || held) return null;
  return (
    <>
      <StepButton side="previous" disabled={index === 0} onClick={() => onGo(index - 1)} />
      <StepButton side="next" disabled={index === count - 1} onClick={() => onGo(index + 1)} />
    </>
  );
}

type StageProps = Omit<PressProps, 'zoom'> & {
  stage: RefObject<HTMLDivElement | null>;
  shots: Shot[];
  zoom: Near;
  /** The marks over the photo in view, which move with it. */
  overlay: ReactNode;
  /** The brush in hand: the photo takes strokes, not presses or swipes. */
  pen: Marking;
  onShape: (photoId: string, aspect: number) => void;
};

/**
 * The photo in view over a blur of itself, the one it replaces leaving to the other side; a swipe
 * goes to the next or the one before, and while it is near, the pointer moves round it. With the
 * brush in hand the photo takes strokes instead, under a line that says so until the first.
 */
function InspectorStage({ stage, shots, zoom, overlay, pen, onShape, ...press }: StageProps) {
  const { view } = press;
  const { shot, previous, dir } = framesOf(shots, view);
  const pointer = usePress({ ...press, zoom });
  return (
    <div
      ref={stage}
      className="inspector__stage"
      data-zoom={zoom ? '' : undefined}
      data-marking={pen.marking ? '' : undefined}
    >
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
        overlay={overlay}
        onShape={onShape}
        {...(pen.marking ? {} : pointer)}
      />
      <BrushHint pen={pen} />
      <Steps count={shots.length} index={view.index} held={pen.inking} onGo={press.onGo} />
    </div>
  );
}

type AsideProps = {
  issue: Issue;
  shot: Shot;
  today: string;
  /** Whether the photo's data is open. */
  info: boolean;
  pen: Marking;
  aspect: number | null;
  next: number;
  change: ReportAction;
};

/** The column beside the photo: its data, or the mark being drawn and its note. */
function InspectorAside({ issue, shot, today, info, pen, aspect, next, change }: AsideProps) {
  if (!pen.marking) return <PhotoInfo shot={shot} today={today} open={info} />;
  return (
    <MarkingPanel
      issue={issue}
      photo={shot.photo}
      aspect={aspect}
      pen={pen}
      next={next}
      change={change}
    />
  );
}

/** The shape of a photo: as its copy loaded, or as it was when its first mark was drawn. */
function shapeOf(shapes: Record<string, number>, photoId: string, here: readonly MarkedNote[]) {
  return shapes[photoId] ?? here[0]?.mark.aspect ?? null;
}

type InspectorProps = Omit<Opening, 'issueId'> & {
  issue: Issue;
  today: string;
  change: ReportAction;
  onClosed: () => void;
};

/** The inspector's keys: arrows and Home/End go through the photos, i, z, b and m are its tools. */
function useKeys(keys: Record<string, () => void>, pen: Marking) {
  return (event: KeyboardEvent<HTMLDialogElement>) => {
    if (typing(event.target)) return;
    const held = event.metaKey || event.ctrlKey;
    if (held && event.key.toLowerCase() === 'z' && pen.marking) {
      event.preventDefault();
      pen.brush.undo();
      return;
    }
    const action = keys[event.key];
    if (!action || held || event.altKey) return;
    event.preventDefault();
    action();
  };
}

function PhotoInspector({ issue, start, from, intent, today, change, onClosed }: InspectorProps) {
  const { dialog, stage, flyer, phase, close: leave } = useFlights(from, onClosed);
  const shots = shotsOf(issue);
  const marks = marksOf(issue);
  const pen = useMarking(intent);
  const [view, setView] = useState<View>({ index: start, previous: null, step: 0 });
  const [info, setInfo] = useState(false);
  const [zoom, setZoom] = useState<Near>(null);
  const [picked, setPicked] = useState<string | null>(pen.focus);
  const [shapes, setShapes] = useState<Record<string, number>>({});
  const shot = shots[view.index] ?? shots[0]!;
  const here = marks.filter((marked) => marked.mark.photoId === shot.photo.id);
  const aspect = shapeOf(shapes, shot.photo.id, here);
  const last = shots.length - 1;
  const go = (to: number) => {
    const index = Math.min(last, Math.max(0, to));
    if (index === view.index || pen.inking) return;
    setZoom(null);
    setPicked(null);
    setView((now) => ({ index, previous: now.index, step: now.step + 1 }));
  };
  const close = () => leave(shot.photo.id);
  useEffect(() => {
    // The brush put down (or its note saved) takes its column away, and the focus in it: back to
    // the brush's tool, so the inspector's keys keep working.
    const element = dialog.current;
    if (pen.marking || !element || element.contains(document.activeElement)) return;
    element.querySelector<HTMLElement>('[data-tool="brush"]')?.focus({ preventScroll: true });
  }, [pen.marking, dialog]);
  const onKeyDown = useKeys(
    {
      ArrowRight: () => go(view.index + 1),
      ArrowLeft: () => go(view.index - 1),
      Home: () => go(0),
      End: () => go(last),
      i: () => setInfo((open) => !open && !pen.marking),
      z: () => setZoom((near) => (near || pen.marking ? null : { x: 50, y: 50 })),
      b: () => {
        setZoom(null);
        pen.toggle();
      },
      m: pen.toggleShown,
    },
    pen,
  );
  const overlay =
    aspect === null ? null : (
      <StageMarks
        marks={here}
        next={marks.length + 1}
        aspect={aspect}
        pen={pen}
        picked={picked}
        onPick={(marked) => setPicked(marked?.note.id ?? null)}
        today={today}
      />
    );
  return (
    <dialog
      ref={dialog}
      aria-label={`Fotos de ${issueCode(issue.number)}`}
      data-phase={phase}
      className="inspector"
      onCancel={(event) => {
        event.preventDefault();
        if (pen.marking) pen.stop();
        else if (picked) setPicked(null);
        else close();
      }}
      onKeyDown={onKeyDown}
    >
      <div
        className="inspector__frame"
        data-info={info || pen.marking ? '' : undefined}
        data-marking={pen.marking ? '' : undefined}
      >
        <InspectorHead
          issue={issue}
          shot={shot}
          index={view.index}
          count={shots.length}
          today={today}
          info={info}
          pen={pen}
          marked={marks.length > 0}
          onInfo={() => setInfo((open) => !open)}
          onClose={close}
        />
        <InspectorStage
          stage={stage}
          shots={shots}
          view={view}
          zoom={zoom}
          overlay={overlay}
          pen={pen}
          onShape={(photoId, shape) => setShapes((now) => ({ ...now, [photoId]: shape }))}
          onGo={go}
          onPress={(point) => {
            setPicked(null);
            if (!point.inside) close();
            else setZoom((near) => (near ? null : { x: point.x, y: point.y }));
          }}
        />
        <InspectorAside
          issue={issue}
          shot={shot}
          today={today}
          info={info}
          pen={pen}
          aspect={aspect}
          next={marks.length + 1}
          change={change}
        />
        <Strip shots={shots} index={view.index} locked={pen.inking} onPick={go} />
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
