import { render } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { GrainHorizon, type HorizonHandle } from '../components/grain-horizon';
import {
  birdsAt,
  dustLight,
  LIFT_SECONDS,
  liftAt,
  paintHorizon,
  STARTLED_SECONDS,
  STILL_FRAME,
  workersAt,
  type HorizonFrame,
  type HorizonPalette,
} from '../lib/grain-horizon';

const POLAR = '241,243,244';
const GLACIAL = '156,198,224';
const RACING = '228,0,43';
const palette: HorizonPalette = {
  polar: [241, 243, 244],
  glacial: [156, 198, 224],
  racing: [228, 0, 43],
};

function at(time: number, work = 0, rest: Partial<HorizonFrame> = {}): HorizonFrame {
  return { time, work, stir: 0, surge: null, startled: null, ...rest };
}

/**
 * Paints a band `size` CSS pixels at density 2 and reads it back: its dots by colour, and a count
 * of the dots in a box given in CSS pixels from the band's middle (x) and from its foot (y, up).
 */
function paint(frame: HorizonFrame, size: [number, number] = [1180, 128]) {
  const [width, height] = [size[0] * 2, size[1] * 2];
  const pixels = new Uint8ClampedArray(width * height * 4);
  paintHorizon({ pixels, width, height, ratio: 2 }, frame, palette);
  const colours = new Map<string, number>();
  const dots: [number, number][] = [];
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    const key = `${pixels[i]},${pixels[i + 1]},${pixels[i + 2]}`;
    colours.set(key, (colours.get(key) ?? 0) + 1);
    const pixel = i / 4;
    dots.push([(pixel % width) / 2 - size[0] / 2, size[1] - Math.floor(pixel / width) / 2]);
  }
  const count = (x0: number, x1: number, y0: number, y1: number) =>
    dots.filter(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1).length;
  return { pixels, colours, count };
}

/** Where the tower crane is a share of the way through its cycle. */
function liftThrough(share: number) {
  const { trolley, hook, beam } = liftAt(share * LIFT_SECONDS);
  // Rounded to hundredths, and + 0 so that -0 reads as 0.
  return [trolley, hook, beam].map((value) => Math.round(value * 100) / 100 + 0);
}

describe('grain horizon crane', () => {
  it('slings a beam at the stack, lifts it clear of the tower and sets it on the top slab', () => {
    expect(liftThrough(0)).toEqual([-214, 8, 0]);
    expect(liftThrough(0.08)).toEqual([-214, 8, 1]);
    expect(liftThrough(0.38)).toEqual([-214, 109, 1]);
    expect(liftThrough(0.6)).toEqual([-286, 109, 1]);
    expect(liftThrough(0.68)).toEqual([-286, 104, 1]);
  });

  it('lets the beam go and comes back for the next, every cycle alike', () => {
    const back = liftAt(0.8 * LIFT_SECONDS);
    const again = liftAt(5 + LIFT_SECONDS);

    expect(back.beam).toBe(0);
    expect(back.trolley).toBeGreaterThan(-286);
    expect(back.trolley).toBeLessThan(-214);
    expect(again.trolley).toBeCloseTo(liftAt(5).trolley);
    expect(again.hook).toBeCloseTo(liftAt(5).hook);
  });

  it('moves smoothly, without jumps', () => {
    // At its fastest the hook runs about 40px a second, 2px in a twentieth of one.
    for (let work = 0; work < LIFT_SECONDS; work += 0.25) {
      const [now, soon] = [liftAt(work), liftAt(work + 0.05)];
      expect(Math.abs(soon.trolley - now.trolley)).toBeLessThan(3);
      expect(Math.abs(soon.hook - now.hook)).toBeLessThan(3);
    }
  });
});

describe('grain horizon dust', () => {
  it('is fullest on the horizon line in the middle and thins up and out to the ends', () => {
    const dust = (u: number, h: number) => dustLight(u, h, STILL_FRAME);

    expect(dust(0, 0)).toBeGreaterThan(dust(0, 1));
    expect(dust(0, 1)).toBeGreaterThan(dust(0, 2));
    expect(dust(0, 0)).toBeGreaterThan(dust(0.8, 0));
    expect(dust(1, 0)).toBe(0);
  });

  it("runs a question's pulse from the middle out to the ends", () => {
    const pulse = (u: number, surge: number) =>
      dustLight(u, 0, at(0, 0, { surge })) - dustLight(u, 0, STILL_FRAME);

    expect(pulse(0.1, 0.1)).toBeGreaterThan(pulse(0.6, 0.1));
    expect(pulse(0.66, 0.6)).toBeGreaterThan(pulse(0.1, 0.6));
  });
});

describe('grain horizon painting', () => {
  it('paints the same moment the same way', () => {
    expect(paint(at(3.2, 7)).pixels).toEqual(paint(at(3.2, 7)).pixels);
  });

  it('draws the site in Glacial, its windows in Polar and its warning lights in Racing', () => {
    const { colours } = paint(at(0.5, 3));

    expect([...colours.keys()].sort()).toEqual([GLACIAL, POLAR, RACING].sort());
    expect(colours.get(GLACIAL)).toBeGreaterThan(colours.get(POLAR) ?? 0);
    expect(colours.get(GLACIAL)).toBeGreaterThan(colours.get(RACING) ?? 0);
  });

  it('stands low, and leaves the middle to the dust on the horizon line', () => {
    // Between two crossings of the flock.
    const { count } = paint(at(30, 4));

    expect(count(-590, 590, 124, 128)).toBe(0);
    expect(count(-120, 120, 20, 128)).toBe(0);
    expect(count(-330, -238, 10, 90)).toBeGreaterThan(200);
  });

  it("shows the crane's work", () => {
    expect(paint(at(1, 0)).pixels).not.toEqual(paint(at(1, 0.55 * LIFT_SECONDS)).pixels);
  });

  it('raises the dust while stirred, and runs a pulse along it when a question goes', () => {
    const middle = (frame: HorizonFrame) => paint(frame).count(-100, 100, 0, 16);
    const crest = (frame: HorizonFrame) => paint(frame).count(370, 410, 0, 6);

    expect(middle(at(4, 0, { stir: 1 }))).toBeGreaterThan(middle(at(4)));
    expect(crest(at(4, 0, { surge: 0.6 }))).toBeGreaterThan(crest(at(4)));
  });

  it('draws the site smaller in a narrow band, still low', () => {
    const { count } = paint(at(2, 4), [390, 128]);

    expect(count(-195, 195, 0, 128)).toBeGreaterThan(0);
    expect(count(-195, 195, 124, 128)).toBe(0);
  });
});

describe('grain horizon lives', () => {
  // Out to each side of the middle, in site units; at 30s the flock is between crossings.
  const reach = 680;
  const quiet = 30;
  const perch = 117;

  it('keeps two birds sitting on the jib near its tip', () => {
    const birds = birdsAt(at(quiet), reach);

    expect(birds.map(({ x, y }) => [x, y])).toEqual([
      [-338, perch],
      [-351, perch],
    ]);
  });

  it('startles them off the jib with a question, and brings them back to sit', () => {
    const birds = (startled: number) => birdsAt(at(quiet, 0, { startled }), reach);
    const [early, later] = [birds(0.8)[0], birds(2)[0]];

    expect(early?.x).toBeLessThan(-338);
    expect(early?.y).toBeGreaterThan(perch);
    expect(later?.x).toBeLessThan(early?.x ?? 0);
    expect(birds(8)).toHaveLength(0);
    expect(birds(14)).toHaveLength(2);
    expect(birds(STARTLED_SECONDS - 0.1)[0]?.x).toBeCloseTo(-338, 0);
  });

  it('sends a flock across the sky now and then, beating its wings', () => {
    const flying = (time: number) => birdsAt(at(time), reach).filter(({ y }) => y !== perch);
    const [now, soon] = [flying(5), flying(6)];

    expect(flying(quiet)).toHaveLength(0);
    expect(now).toHaveLength(4);
    expect(soon[0]?.x).not.toBe(now[0]?.x);
    now.forEach(({ y }) => expect(y).toBeGreaterThan(80));
    now.forEach(({ y }) => expect(y).toBeLessThan(125));
    const wings = new Set(
      Array.from({ length: 12 }, (_, k) => JSON.stringify(flying(5 + k / 7)[1]?.dots)),
    );
    expect(wings.size).toBeGreaterThan(1);
  });

  it('walks its workers along their floors, pausing at each end', () => {
    for (let time = 0; time < 60; time += 0.5) {
      const [first, second, third] = workersAt(time);
      expect(first?.x).toBeGreaterThanOrEqual(-322);
      expect(first?.x).toBeLessThanOrEqual(-272);
      expect(second?.x).toBeGreaterThanOrEqual(-298);
      expect(third?.x).toBeLessThanOrEqual(236);
    }
    expect(workersAt(3)[0]?.x).not.toBe(workersAt(9)[0]?.x);
    expect(workersAt(0.2)[0]?.x).toBeCloseTo(workersAt(0.6)[0]?.x ?? 0, 0);
  });
});

describe('GrainHorizon', () => {
  it('is hidden decoration that takes what the conversation tells it, even without a canvas', () => {
    const horizon = createRef<HorizonHandle>();
    const { container } = render(<GrainHorizon ref={horizon} className="h-32" />);
    const box = container.firstElementChild;

    expect(box?.getAttribute('aria-hidden')).toBe('true');
    expect(box?.querySelector('canvas.grain-horizon')).not.toBeNull();
    expect(() => {
      horizon.current?.stir();
      horizon.current?.surge();
    }).not.toThrow();
  });
});
