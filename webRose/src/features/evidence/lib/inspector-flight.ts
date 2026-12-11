/**
 * The flight of a photo between its thumbnail on the page and the inspector (photo-inspector.tsx):
 * the photo shown whole, as the inspector shows it, is moved and cropped until it looks exactly like
 * the thumbnail, which shows it cropped to fill its box; animating from there to rest (or back)
 * makes the thumbnail grow into the photo. Only `transform` and `clip-path` move.
 */

export type Box = { x: number; y: number; width: number; height: number };

/** The box a picture of `ratio` (width over height) takes shown whole, centred, inside `frame`. */
export function containBox(frame: Box, ratio: number): Box {
  if (!(ratio > 0) || frame.width <= 0 || frame.height <= 0) return frame;
  const width = Math.min(frame.width, frame.height * ratio);
  const height = width / ratio;
  return {
    x: frame.x + (frame.width - width) / 2,
    y: frame.y + (frame.height - height) / 2,
    width,
    height,
  };
}

export type Pose = { transform: string; clipPath: string };

const px = (value: number) => `${Math.round(value * 100) / 100}px`;

/**
 * The pose that makes a photo laid out in `whole` (transform origin at its top left) look like
 * `thumb`, a box that shows it cropped to fill, with corners of `radius`.
 */
export function thumbPose(whole: Box, thumb: Box, radius: number): Pose {
  const scale = Math.max(thumb.width / whole.width, thumb.height / whole.height);
  const left = thumb.x + thumb.width / 2 - (whole.width * scale) / 2;
  const top = thumb.y + thumb.height / 2 - (whole.height * scale) / 2;
  const inset = {
    top: (thumb.y - top) / scale,
    right: whole.width - (thumb.x + thumb.width - left) / scale,
    bottom: whole.height - (thumb.y + thumb.height - top) / scale,
    left: (thumb.x - left) / scale,
  };
  return {
    transform: `translate(${px(left - whole.x)}, ${px(top - whole.y)}) scale(${scale.toFixed(4)})`,
    clipPath: `inset(${px(inset.top)} ${px(inset.right)} ${px(inset.bottom)} ${px(inset.left)} round ${px(radius / scale)})`,
  };
}

/** The photo at rest, whole, with corners of `radius`. */
export function restPose(radius: number): Pose {
  return {
    transform: 'translate(0px, 0px) scale(1)',
    clipPath: `inset(0px 0px 0px 0px round ${px(radius)})`,
  };
}

/** The box of an element on screen, if it is laid out and at least partly in view. */
export function boxInView(element: Element | null): Box | null {
  if (!element) return null;
  const { x, y, width, height } = element.getBoundingClientRect();
  const seen = width > 0 && height > 0 && y + height > 0 && y < window.innerHeight;
  return seen ? { x, y, width, height } : null;
}

/** Plays a flight from one pose to the other; it resolves when it lands, or at once without motion. */
export function fly(element: HTMLElement, from: Pose, to: Pose, duration: number): Promise<void> {
  if (typeof element.animate !== 'function') return Promise.resolve();
  const easing = 'cubic-bezier(0.16, 1, 0.3, 1)';
  const flight = element.animate([from, to], { duration, easing, fill: 'forwards' });
  return flight.finished.then(
    () => undefined,
    () => undefined,
  );
}
