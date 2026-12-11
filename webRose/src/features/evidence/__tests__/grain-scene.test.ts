import { describe, expect, it } from 'vitest';
import { inkAt, inkOf } from '@/shared/lib/grain-ink';
import { buildingLayout, drawBuilding, FLOORS, liftAt } from '../lib/grain-building';
import { depthOf, drawDepth } from '../lib/grain-depth';
import { readPlace, wholeZone, zoneOf } from '../lib/grain-place';
import {
  BLANK_DRAFT,
  flightBox,
  framedIn,
  ReportMarks,
  STORY_SEALED,
  StoryDirector,
  storyCues,
  type ReportDraft,
} from '../lib/grain-report';
import { axisLetter, textWidth } from '../lib/grain-type';

const [WIDE, TALL] = [620, 280];
const layout = buildingLayout(WIDE, TALL);

function draft(change: Partial<ReportDraft>): ReportDraft {
  return { ...BLANK_DRAFT, ...change };
}

/** Marks that already show all the report says. */
function settled(change: Partial<ReportDraft>): ReportMarks {
  const marks = new ReportMarks(layout);
  marks.setDraft(draft(change));
  marks.step(Infinity);
  return marks;
}

describe('buildingLayout', () => {
  it('stands the finished obra on the pavement, centred, with its floors and axes', () => {
    expect(layout.ground).toBe(TALL - 14);
    expect(layout.levels).toHaveLength(FLOORS + 1);
    expect(layout.levels[0]).toBe(layout.ground);
    // Each floor above the last, the shop floor the tallest.
    const heights = layout.levels.slice(1).map((y, at) => (layout.levels[at] ?? 0) - y);
    expect(Math.max(...heights)).toBe(heights[0]);
    expect(heights.every((height) => height >= layout.floor)).toBe(true);
    expect(layout.axes.length - 1).toBeGreaterThanOrEqual(4);
    expect(layout.axes.length - 1).toBeLessThanOrEqual(10);
    const whole = wholeZone(layout);
    expect(whole.x).toBeGreaterThan(0);
    expect(whole.x + whole.w).toBeLessThan(WIDE);
    expect(whole.y).toBeGreaterThan(0);
  });

  it('adds the wing where it fits and keeps the tower on a phone', () => {
    expect(layout.wing).not.toBeNull();
    const phone = buildingLayout(340, 208);
    expect(phone.wing).toBeNull();
    expect(phone.axes.length - 1).toBeGreaterThanOrEqual(4);
    expect(phone.left).toBeGreaterThanOrEqual(0);
  });

  it('draws the obra in grain and leaves the sky clear', () => {
    const ink = drawBuilding(layout);
    const column = (layout.axes[0] ?? 0) - 1;
    expect(inkAt(ink, column, (layout.levels[3] ?? 0) - 5)?.cover ?? 0).toBeGreaterThan(0.5);
    expect(inkAt(ink, 2, 2)).toBeNull();
  });

  it('leaves the pavement to the street lamps: no trees beside the obra', () => {
    const ink = drawBuilding(layout);
    const lamp = layout.lamps[0] ?? 0;
    expect(lamp).toBeLessThan(layout.left);
    for (let x = lamp + 8; x < layout.left - 10; x += 1) {
      for (let y = layout.ground - layout.floor * 2; y < layout.ground - 1; y += 1) {
        expect(inkAt(ink, x, y)).toBeNull();
      }
    }
  });

  it('rides the lift between the ground and the roof', () => {
    for (const time of [0, 1.7, 4.2, 9.9, 23.5]) {
      const y = liftAt(layout, time);
      expect(y).toBeLessThanOrEqual(layout.ground);
      expect(y).toBeGreaterThanOrEqual(layout.levels[FLOORS] ?? 0);
    }
  });
});

describe('readPlace', () => {
  it('reads the floor, the axis and the roof as the site says them', () => {
    expect(readPlace('Nivel 3, eje C-4')).toEqual({ floor: 3, axis: 2, roof: false });
    expect(readPlace('N5')).toEqual({ floor: 5, axis: null, roof: false });
    expect(readPlace('piso 2, columna B')).toEqual({ floor: 2, axis: 1, roof: false });
    expect(readPlace('Planta baja')).toEqual({ floor: 1, axis: null, roof: false });
    expect(readPlace('Azotea')).toEqual({ floor: null, axis: null, roof: true });
    expect(readPlace('Bodega de material')).toEqual({ floor: null, axis: null, roof: false });
    expect(readPlace('  ')).toBeNull();
  });
});

describe('zoneOf', () => {
  it("points at a floor's band, an axis's column, a bay, the roof or the whole obra", () => {
    const whole = wholeZone(layout);
    const floor = zoneOf(layout, { floor: 3, axis: null, roof: false });
    expect(floor.w).toBeGreaterThan(layout.right - layout.left);
    expect(floor.h).toBeLessThanOrEqual(layout.floor + 2);
    const column = zoneOf(layout, { floor: null, axis: 2, roof: false });
    expect(column.w).toBe(layout.bay);
    expect(column.x + column.w / 2).toBeCloseTo(layout.axes[2] ?? 0, 0);
    const bay = zoneOf(layout, { floor: 3, axis: 2, roof: false });
    expect(bay).toEqual({ x: column.x, y: floor.y, w: column.w, h: floor.h });
    const roof = zoneOf(layout, { floor: null, axis: null, roof: true });
    expect(roof.y + roof.h).toBeLessThanOrEqual((layout.levels[FLOORS] ?? 0) + 1);
    // An axis the obra does not have, or nothing known, is the whole obra.
    expect(zoneOf(layout, { floor: null, axis: 25, roof: false })).toEqual(whole);
  });
});

describe('the marks of a report', () => {
  it('looks round the obra while the report says nothing', () => {
    const view = new ReportMarks(layout).view(1);
    expect(view.zone).toBeNull();
    expect(view.pin).toBeNull();
    expect(view.comet?.alpha).toBe(1);
  });

  it('traces where the report points and stands the pin over it', () => {
    const marks = settled({ place: 'Nivel 3, eje C', kind: 'quality' });
    const view = marks.view(2);
    expect(view.zone?.x).toBeCloseTo(zoneOf(layout, { floor: 3, axis: 2, roof: false }).x, 0);
    expect(view.focus).toBeGreaterThan(0.95);
    expect(view.trace?.alpha).toBeGreaterThan(0.95);
    expect(view.pin?.kind).toBe('quality');
    expect(view.comet).toBeNull();
  });

  it('points at the whole obra once only its kind is said', () => {
    const view = settled({ kind: 'safety' }).view(1);
    expect(view.zone).toEqual(wholeZone(layout));
    expect(view.focus).toBeLessThan(0.05);
  });

  it('shows the floors and axes while Dónde has the focus', () => {
    expect(settled({ aiming: true }).view(1).labels.show).toBeGreaterThan(0.95);
    expect(settled({ place: 'Nivel 4' }).view(1).labels).toMatchObject({ floor: 4, show: 0 });
  });

  it('turns Racing and pulses when critical, pulses Glacial when high', () => {
    const critical = settled({ place: 'Nivel 2', priority: 'critical' }).view(1);
    expect(critical.hue).toBe('racing');
    expect(critical.rings[0]?.hue).toBe('racing');
    const high = settled({ place: 'Nivel 2', priority: 'high' }).view(1);
    expect(high.hue).toBe('glacial');
    expect(high.rings[0]?.hue).toBe('glacial');
    expect(settled({ place: 'Nivel 2' }).view(1).rings).toEqual([]);
  });

  it('flashes with each photo, closes its corners and sends its print down', () => {
    const marks = settled({ place: 'Nivel 3' });
    marks.shoot(1, 10);
    const shot = marks.view(10.02);
    expect(shot.flash).toBeGreaterThan(0.8);
    expect(shot.corners).not.toBeNull();
    const flying = marks.view(10.6);
    expect(flying.flash).toBe(0);
    expect(flying.prints).toHaveLength(1);
    expect(marks.view(12).prints).toEqual([]);
  });

  it('rises from the pin while sent, and seals the report once saved', () => {
    const marks = settled({ place: 'Nivel 3', kind: 'delay' });
    marks.setPhase('sending', 4);
    expect(marks.view(4.5).stream).toBeCloseTo(0.5);
    marks.setPhase('sealed', 5);
    const sealing = marks.view(5.3);
    expect(sealing.stream).toBeNull();
    expect(sealing.rings.some((ring) => ring.reach > 20)).toBe(true);
    expect(marks.view(5.85).scan?.p).toBeCloseTo(0.5);
    const sealed = marks.view(6.3);
    expect(sealed.check).toBe(1);
    expect(sealed.pin?.lift).toBe(0);
  });
});

describe("the obra's depth", () => {
  it('runs back inside the scene, from a phone to a wide report', () => {
    for (const [wide, tall] of [
      [WIDE, TALL],
      [390, 208],
      [1100, 208],
      [560, 300],
    ] as const) {
      const scene = buildingLayout(wide, tall);
      const rise = depthOf(scene);
      expect(rise).toBeGreaterThanOrEqual(8);
      expect(scene.left - 2 * rise).toBeGreaterThanOrEqual(0);
      expect((scene.levels[FLOORS] ?? 0) - rise).toBeGreaterThan(0);
    }
  });

  it('draws its edges back from the corners as it builds, and sweeps a plane through it', () => {
    const rise = depthOf(layout);
    const roof = layout.levels[FLOORS] ?? 0;
    const half = Math.floor(rise / 2) * 2;
    // Two to the left for each one up, from the tower's top left corner.
    const onEdge = { x: layout.left - half, y: roof - half / 2 };
    const nothing = inkOf(WIDE, TALL);
    drawDepth(nothing, layout, { build: 0, sweep: null, alpha: 1 });
    expect(nothing.cover.some((cover) => cover > 0)).toBe(false);
    const built = inkOf(WIDE, TALL);
    drawDepth(built, layout, { build: 1, sweep: null, alpha: 1 });
    expect(inkAt(built, onEdge.x, onEdge.y)).toMatchObject({ hue: 'glacial' });
    expect(inkAt(built, onEdge.x, onEdge.y)?.cover ?? 0).toBeGreaterThan(0.7);
    const back = { x: layout.left - 2 * rise, y: (roof + layout.ground) / 2 - rise };
    expect(inkAt(built, back.x, back.y)?.cover ?? 0).toBeGreaterThan(0.5);
    const swept = inkOf(WIDE, TALL);
    drawDepth(swept, layout, { build: 1, sweep: 0.5, alpha: 1 });
    const plane = { x: layout.left - half, y: (roof + layout.ground) / 2 - half / 2 };
    expect(inkAt(swept, plane.x, plane.y)).toMatchObject({ hue: 'polar' });
  });

  it('builds while the report is sent, sweeps once built, and fades once saved', () => {
    const marks = settled({ place: 'Nivel 3', kind: 'delay' });
    expect(marks.view(3).depth).toBeNull();
    marks.setPhase('sending', 4);
    expect(marks.view(4.4).depth).toMatchObject({ sweep: null, alpha: 1 });
    expect(marks.view(4.4).depth?.build).toBeCloseTo(0.5);
    expect(marks.view(5.4).depth?.sweep).toBeGreaterThan(0);
    marks.setPhase('sealed', 5.5);
    expect(marks.view(5.6).depth).toMatchObject({ sweep: null, alpha: 1 });
    expect(marks.view(5.6).depth?.build).toBeCloseTo(1.5 / 0.8);
    expect(marks.view(5.95).depth?.alpha).toBeLessThan(1);
    expect(marks.view(6.4).depth).toBeNull();
  });

  it('fades too when the report comes back unsaved', () => {
    const marks = settled({ place: 'Nivel 3', kind: 'delay' });
    marks.setPhase('sending', 4);
    marks.setPhase('writing', 4.2);
    expect(marks.view(4.3).depth).toMatchObject({ sweep: null, alpha: 1 });
    expect(marks.view(4.3).depth?.build).toBeCloseTo(0.25);
    expect(marks.view(5.2).depth).toBeNull();
  });
});

describe('the story on the empty page', () => {
  it('writes a floor, then an axis and a kind, shoots, sends and seals, then starts over', () => {
    const cues = storyCues(layout, 2, 7);
    const times = cues.map((cue) => cue.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    const places = cues.flatMap((cue) => (cue.draft?.place ? [cue.draft.place] : []));
    expect(places[0]).toMatch(/^Nivel [2-8]$/);
    expect(places[1]).toMatch(/^Nivel [2-8], eje [B-K]$/);
    expect(cues.map((cue) => cue.phase).filter(Boolean)).toEqual([
      'writing',
      'sending',
      'sealed',
      'writing',
    ]);
    expect(cues.some((cue) => cue.shoot === 1)).toBe(true);
    expect(storyCues(layout, 2, 7)).toEqual(cues);
  });

  it("plays the script on a report's marks, sealed by its end", () => {
    const marks = new ReportMarks(layout);
    new StoryDirector(7).play(marks, layout, STORY_SEALED);
    marks.step(Infinity);
    const view = marks.view(STORY_SEALED);
    expect(view.zone).not.toBeNull();
    expect(view.check).toBe(1);
  });
});

describe('prints and type', () => {
  it('flies a print from where it was shot to where it lands, along an arc', () => {
    const from = { x: 100, y: 60, w: 40, h: 30 };
    const to = { x: 10, y: 300, w: 40, h: 30 };
    expect(flightBox(from, to, 0)).toEqual(from);
    expect(flightBox(from, to, 1)).toEqual(to);
    expect(flightBox(from, to, 0.5, 20).y).toBeLessThan((from.y + to.y) / 2);
    const framed = framedIn(layout, wholeZone(layout));
    expect(framed.x).toBeGreaterThanOrEqual(0);
    expect(framed.y + framed.h).toBeLessThanOrEqual(layout.ground);
  });

  it('letters the axes from A and measures text in its 3 by 5 type', () => {
    expect([0, 1, 2, 10].map(axisLetter)).toEqual(['A', 'B', 'C', 'K']);
    expect(textWidth('8')).toBe(3);
    expect(textWidth('12')).toBe(7);
  });
});
