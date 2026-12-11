import { describe, expect, it } from 'vitest';
import { inkAt, inkOf } from '@/shared/lib/grain-ink';
import { drawPrint, finderBox, pictureOf, stampWidth } from '../lib/grain-finder';
import { drawObra, obraLayout } from '../lib/grain-obra';
import { BEATS, captureFrame, shotsAt, spotAt, stillStory, storyFrame } from '../lib/grain-story';

const [WIDE, TALL, ROLL] = [900, 240, 135];
const stampOf = (round: number) => `09:4${round}`;

describe('obraLayout', () => {
  it('stands the half-built obra on the ground with its crane, the roll at the right', () => {
    const layout = obraLayout(WIDE, TALL, ROLL);
    expect(layout.ground).toBe(TALL - 16);
    expect(layout.levels).toHaveLength(7);
    expect(layout.crane).not.toBeNull();
    expect(layout.poured).toBeGreaterThan(layout.left);
    expect(layout.poured).toBeLessThan(layout.right);
    // The prints fit in the roll, clear of the obra.
    expect(layout.slots.length).toBeGreaterThanOrEqual(2);
    for (const slot of layout.slots) {
      expect(slot.x).toBeGreaterThanOrEqual(WIDE - ROLL - 16);
      expect(slot.x + slot.w).toBeLessThanOrEqual(WIDE - 16);
    }
  });

  it('keeps the crane on a phone and leaves it out where it does not fit', () => {
    expect(obraLayout(360, 208, 84).crane).not.toBeNull();
    const narrow = obraLayout(280, 208, 84);
    expect(narrow.crane).toBeNull();
    expect(narrow.slots.length).toBeGreaterThanOrEqual(1);
  });

  it('opens cracks only on the frame, floors 2 to 5', () => {
    const layout = obraLayout(WIDE, TALL, ROLL);
    const top = layout.levels[6] ?? 0;
    expect(layout.spots.length).toBeGreaterThan(0);
    for (const spot of layout.spots) {
      expect(spot.x).toBeGreaterThanOrEqual(layout.left);
      expect(spot.x).toBeLessThanOrEqual(layout.right);
      expect(spot.y).toBeGreaterThan(top);
      expect(spot.y).toBeLessThan(layout.ground);
    }
  });

  it('draws the structure in grain', () => {
    const layout = obraLayout(WIDE, TALL, ROLL);
    const ink = drawObra(layout);
    const [column] = layout.axes;
    expect(inkAt(ink, column ?? 0, layout.ground - layout.floor * 3)?.cover ?? 0).toBeGreaterThan(
      0.5,
    );
    expect(inkAt(ink, 2, 2)).toBeNull();
  });
});

describe('the story of a round', () => {
  const layout = obraLayout(WIDE, TALL, ROLL);
  const spot = spotAt(layout, 0, 7);

  it('searches with the viewfinder open and blurred, then holds on the crack, sharp', () => {
    const searching = storyFrame(layout, 1.2, 7, stampOf);
    expect(searching.finder.open).toBeGreaterThan(0);
    expect(searching.finder.blur).toBeGreaterThan(0);
    const held = storyFrame(layout, BEATS.focus + 0.05, 7, stampOf);
    expect(held.finder.center.x).toBeCloseTo(spot?.x ?? 0, 0);
    expect(held.finder.center.y).toBeCloseTo(spot?.y ?? 0, 0);
    expect(held.finder.blur).toBeCloseTo(0, 1);
    expect(held.crack?.cover ?? 0).toBeGreaterThan(0.6);
  });

  it('shoots once sharp, and the print lands in the roll with its hour', () => {
    expect(storyFrame(layout, BEATS.focus + 0.02, 7, stampOf).flash).toBeGreaterThan(0.5);
    expect(storyFrame(layout, BEATS.flash + 0.02, 7, stampOf).flash).toBe(0);
    const landed = storyFrame(layout, BEATS.land + 0.5, 7, stampOf);
    const print = landed.prints.at(-1);
    expect(print?.stamp?.text).toBe('09:40');
    expect(print?.check).toBe(0);
    expect(landed.crack?.sparks).toBeGreaterThan(0);
  });

  it('mends the crack, then checks the print: the incidencia closed', () => {
    const closed = storyFrame(layout, BEATS.check + 0.1, 7, stampOf);
    expect(closed.crack).toBeNull();
    expect(closed.prints.at(-1)?.check).toBe(1);
  });

  it('holds a still frame for reduced motion: the viewfinder closed on a crack, prints taken', () => {
    const still = stillStory(layout, 7, stampOf);
    expect(still.finder.open).toBe(0);
    expect(still.finder.blur).toBe(0);
    expect(still.prints.length).toBeGreaterThan(0);
  });
});

describe('the report’s capture', () => {
  const layout = obraLayout(WIDE, TALL, ROLL);

  it('finds the crack and waits on it, without prints of its own', () => {
    const frame = captureFrame(layout, BEATS.focus + 2, 7, { x: 100, y: 100 });
    const spot = spotAt(layout, 0, 7);
    expect(frame.finder.center.x).toBeCloseTo(spot?.x ?? 0, 0);
    expect(frame.prints).toEqual([]);
  });

  it('flashes at each shot and sends at most three prints down out of the scene', () => {
    const framed = finderBox({ x: 300, y: 120 }, layout.finder);
    const shots = [{ since: 1, shot: { framed, crack: null }, count: 5 }];
    expect(shotsAt(layout, shots, 1.02).flash).toBeGreaterThan(0.8);
    const flying = shotsAt(layout, shots, 1.6);
    expect(flying.prints.length).toBeLessThanOrEqual(3);
    expect(flying.prints.length).toBeGreaterThan(0);
    const gone = shotsAt(layout, shots, 3);
    expect(gone).toEqual({ flash: 0, prints: [] });
  });
});

describe('prints', () => {
  it('copy what the viewfinder framed and hide what is behind them', () => {
    const layout = obraLayout(WIDE, TALL, ROLL);
    const obra = drawObra(layout);
    const over = inkOf(WIDE, TALL);
    const framed = finderBox({ x: layout.axes[1] ?? 0, y: layout.levels[3] ?? 0 }, layout.finder);
    const outer = { x: 700, y: 150, w: 34, h: 31 };
    drawPrint(over, obra, { outer, shot: { framed, crack: null }, alpha: 1 });
    expect(over.solid[155 * WIDE + 710]).toBe(1);
    const picture = pictureOf(outer);
    expect(picture.w).toBeLessThan(outer.w);
    expect(picture.y + picture.h).toBeLessThan(outer.y + outer.h);
  });

  it('measure their typed hour', () => {
    expect(stampWidth('09:41')).toBeGreaterThan(stampWidth('9'));
  });
});
