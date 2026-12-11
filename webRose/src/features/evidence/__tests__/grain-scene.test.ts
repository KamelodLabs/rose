import { describe, expect, it } from 'vitest';
import { inkAt, inkOf } from '@/shared/lib/grain-ink';
import { buildingLayout, drawBuilding, FLOORS, liftAt, mastOf } from '../lib/grain-building';
import { aimSeconds, sectionsOf, wholeView, type Camera } from '../lib/grain-camera';
import { drawDepth } from '../lib/grain-depth';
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
import { CRANE_SECONDS, drawYard, drawYardLife, dropOf, tackleAt, yardOf } from '../lib/grain-yard';

const [WIDE, TALL] = [620, 280];
const layout = buildingLayout(WIDE, TALL);
/** The scenes the obra is drawn in: a phone, the report's on a desk, the empty page's. */
const SCENES = [
  [343, 224],
  [675, 288],
  [1286, 288],
  [WIDE, TALL],
  [1329, 554],
] as const;

function draft(change: Partial<ReportDraft>): ReportDraft {
  return { ...BLANK_DRAFT, ...change };
}

/** Marks that already show all the report says: in the report, or on the empty page. */
function settled(change: Partial<ReportDraft>, near = true): ReportMarks {
  const marks = new ReportMarks(layout, near);
  marks.setDraft(draft(change));
  marks.step(Infinity);
  return marks;
}

function expectCamera(camera: Camera, toBe: Camera): void {
  expect(camera.x).toBeCloseTo(toBe.x, 6);
  expect(camera.y).toBeCloseTo(toBe.y, 6);
  expect(camera.scale).toBeCloseTo(toBe.scale, 6);
}

/** Whether `camera`'s view of the scene holds `box` whole. */
function inView(camera: Camera, box: { x: number; y: number; w: number; h: number }): boolean {
  const [halfWide, halfTall] = [WIDE / (2 * camera.scale), TALL / (2 * camera.scale)];
  return (
    box.x >= camera.x - halfWide &&
    box.x + box.w <= camera.x + halfWide &&
    box.y >= camera.y - halfTall &&
    box.y + box.h <= camera.y + halfTall
  );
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

  it('keeps room for its yard at its sides where six bays still fit, and none on a phone', () => {
    const report = buildingLayout(675, 288);
    expect(report.axes.length - 1).toBe(8);
    expect(report.left).toBeGreaterThanOrEqual(150);
    expect(report.columns - report.end).toBeGreaterThanOrEqual(150);
    expect(buildingLayout(1286, 288).axes.length - 1).toBe(10);
    expect(buildingLayout(343, 224).axes.length - 1).toBe(9);
  });

  it('grows with a large scene as far as its floors, crane and yard still fit', () => {
    // As tall as a card's stage on a desk: the obra grows, eight bays between its yard's sides.
    const large = buildingLayout(1329, 554);
    expect(large.floor).toBeGreaterThan(40);
    expect(large.axes.length - 1).toBe(8);
    const { crane, mixer, scale } = yardOf(large);
    expect(crane?.peak).toBeGreaterThan(20);
    expect((mixer ?? large.columns) + 53 * scale).toBeLessThan(large.columns);
    // From the crane's peak to the pavement it fills most of the scene.
    expect(large.ground - (crane?.peak ?? large.ground)).toBeGreaterThan(large.rows * 0.75);
    // The scenes it had before keep their floors.
    expect(buildingLayout(675, 288).floor).toBe(22);
    expect(buildingLayout(1286, 288).floor).toBe(22);
    expect(buildingLayout(343, 224).floor).toBe(18);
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
    const marks = settled({ place: 'Nivel 3' }, false);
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
  it('runs back up to the right inside the scene, from a phone to the empty page', () => {
    for (const [wide, tall] of SCENES) {
      const scene = buildingLayout(wide, tall);
      expect(scene.depth).toBeGreaterThanOrEqual(8);
      expect(scene.end + 2 * scene.depth).toBeLessThanOrEqual(wide - 8);
      expect(scene.core.y - scene.depth).toBeGreaterThan(0);
    }
  });

  it('draws its edges back from the corners as it builds, hidden where the core stands', () => {
    const { depth, left, core } = layout;
    const roof = layout.levels[FLOORS] ?? 0;
    const k = Math.floor(depth / 2);
    const nothing = inkOf(WIDE, TALL);
    drawDepth(nothing, layout, { build: 0, alpha: 1 });
    expect(nothing.cover.some((cover) => cover > 0)).toBe(false);
    const built = inkOf(WIDE, TALL);
    drawDepth(built, layout, { build: 1, alpha: 1 });
    // Two to the right for each one up, from the tower's top left corner.
    expect(inkAt(built, left + 2 * k, roof - k)).toMatchObject({ hue: 'glacial' });
    expect(inkAt(built, left + 2 * k, roof - k)?.cover ?? 0).toBeGreaterThan(0.7);
    // The core's right side runs back too: its back edge, as far over as the depth.
    const middle = Math.round((core.y + (layout.wing?.y ?? layout.ground)) / 2);
    expect(inkAt(built, core.x + core.w + 2 * depth, middle - depth)?.cover ?? 0).toBeGreaterThan(
      0.5,
    );
    // The roof's back edge runs until the core, taller, stands in front of it.
    const back = roof - depth;
    expect(inkAt(built, core.x + 20, back)?.cover ?? 0).toBeGreaterThan(0.5);
    expect(inkAt(built, core.x + 40, back)).toBeNull();
  });

  it('draws from the first photo, stays while the report is open, and fades once saved', () => {
    const marks = settled({ place: 'Nivel 3', kind: 'delay' });
    expect(marks.view(3).depth).toBeNull();
    marks.shoot(1, 4);
    expect(marks.view(4.4).depth).toMatchObject({ alpha: 1 });
    expect(marks.view(4.4).depth?.build).toBeCloseTo(0.5);
    // Another photo, or a report sent back unsaved, keeps it as it is.
    marks.shoot(1, 6);
    marks.setPhase('sending', 8);
    marks.setPhase('writing', 8.3);
    expect(marks.view(10).depth).toMatchObject({ alpha: 1 });
    expect(marks.view(10).depth?.build).toBeCloseTo(6 / 0.8);
    marks.setPhase('sending', 11);
    marks.setPhase('sealed', 12);
    expect(marks.view(12.5).depth?.alpha).toBe(1);
    expect(marks.view(12.95).depth?.alpha).toBeLessThan(1);
    expect(marks.view(13.3).depth).toBeNull();
  });

  it('draws as the report is sent if no photo drew it, and the next story starts flat', () => {
    const marks = settled({ place: 'Nivel 3' }, false);
    marks.setPhase('sending', 4);
    expect(marks.view(4.4).depth?.build).toBeCloseTo(0.5);
    marks.setPhase('sealed', 5);
    marks.setPhase('writing', 6.9);
    expect(marks.view(7).depth).toBeNull();
  });
});

describe("the obra's yard", () => {
  it('stands a crane at its left and a mixer past its depth, where the scene keeps room', () => {
    for (const [wide, tall] of SCENES.slice(1)) {
      const scene = buildingLayout(wide, tall);
      const { crane, mixer, scale } = yardOf(scene);
      expect(crane?.mast).toBeLessThan(scene.left - 30);
      expect(crane?.counter).toBeGreaterThan(0);
      // Its jib over the roof's first bays, clear of the obra's depth.
      expect(crane?.tip).toBeGreaterThan(scene.left);
      expect(crane?.top).toBeLessThan((scene.levels[FLOORS] ?? 0) - scene.depth);
      expect(mixer).toBeGreaterThan(scene.end + 2 * scene.depth);
      expect((mixer ?? wide) + 53 * scale).toBeLessThan(wide);
    }
    expect(yardOf(buildingLayout(343, 224))).toMatchObject({ crane: null, mixer: null });
  });

  it('runs the hook out and down to the roof, between its mast and the plant room, and back', () => {
    const crane = yardOf(layout).crane;
    if (!crane) throw new Error('The scene has room for a crane.');
    const drop = dropOf(layout);
    expect(drop.x).toBeGreaterThan(mastOf(layout).x);
    expect(drop.x).toBeLessThan(layout.plant.x);
    const down = tackleAt(crane, layout, 0);
    expect(down.trolley).toBeCloseTo(crane.pickup);
    expect(down.hook).toBeCloseTo(layout.ground - 22);
    const out = tackleAt(crane, layout, CRANE_SECONDS * 0.46);
    expect(out.trolley).toBeCloseTo(drop.x);
    expect(out.hook).toBeCloseTo(drop.y);
    for (let time = 0; time < CRANE_SECONDS; time += 0.25) {
      const { trolley, hook } = tackleAt(crane, layout, time);
      expect(trolley).toBeGreaterThanOrEqual(crane.pickup - 0.01);
      expect(trolley).toBeLessThan(crane.tip);
      expect(hook).toBeGreaterThan(crane.top);
      expect(hook).toBeLessThan(layout.ground);
    }
  });

  it('draws the crane once, and its hook and the turning drum each frame', () => {
    const yard = yardOf(layout);
    const still = inkOf(WIDE, TALL);
    drawYard(still, layout, yard);
    // The mast's left chord, from the ground up to the jib.
    expect(inkAt(still, (yard.crane?.mast ?? 0) - 6, layout.ground - 60)?.cover).toBe(1);
    const life = inkOf(WIDE, TALL);
    drawYardLife(life, layout, yard, { time: 3, still: false });
    const truck = { x: yard.mixer ?? 0, w: Math.round(53 * yard.scale) };
    let grain = 0;
    for (let x = truck.x; x < truck.x + truck.w; x += 1) {
      for (let y = layout.ground - 30; y < layout.ground; y += 1) {
        grain += inkAt(life, x, y) ? 1 : 0;
      }
    }
    expect(grain).toBeGreaterThan(100);
  });
});

describe('the camera', () => {
  it('goes near no more than 1.8 times, its view kept inside the scene', () => {
    for (const camera of sectionsOf(layout, zoneOf(layout, { floor: 5, axis: 3, roof: false }))) {
      expect(camera.scale).toBeGreaterThan(1);
      expect(camera.scale).toBeLessThanOrEqual(1.8);
      const [halfWide, halfTall] = [WIDE / (2 * camera.scale), TALL / (2 * camera.scale)];
      expect(camera.x - halfWide).toBeGreaterThanOrEqual(-1e-9);
      expect(camera.x + halfWide).toBeLessThanOrEqual(WIDE + 1e-9);
      expect(camera.y - halfTall).toBeGreaterThanOrEqual(-1e-9);
      expect(camera.y + halfTall).toBeLessThanOrEqual(TALL + 1e-9);
    }
  });

  it('takes the report near each photo: by the corner first, the shot fired once there', () => {
    const marks = settled({ place: 'Nivel 3, eje C' });
    marks.shoot(1, 10);
    const aim = 10 + aimSeconds(true);
    expect(marks.view(10.3).flash).toBe(0);
    expect(marks.view(10.3).camera.scale).toBeGreaterThan(1.2);
    expect(marks.view(aim + 0.02).flash).toBeGreaterThan(0.8);
    const framed = framedIn(layout, zoneOf(layout, { floor: 3, axis: 2, roof: false }));
    expect(inView(marks.view(aim + 0.1).camera, framed)).toBe(true);
    expectCamera(marks.view(13).camera, wholeView(layout));
    // The next photo goes straight to its shot.
    marks.shoot(1, 20);
    expect(marks.view(20 + aimSeconds(false) + 0.02).flash).toBeGreaterThan(0.8);
    expect(aimSeconds(false)).toBeLessThan(aimSeconds(true));
  });

  it('tours the obra section by section while the report is sent, then goes back out', () => {
    const marks = settled({ place: 'Nivel 5, eje D' });
    const [corner, side, place] = sectionsOf(
      layout,
      zoneOf(layout, { floor: 5, axis: 3, roof: false }),
    );
    marks.setPhase('sending', 4);
    expectCamera(marks.view(4.45).camera, corner!);
    expectCamera(marks.view(4.95).camera, side!);
    expectCamera(marks.view(5.45).camera, place!);
    marks.setPhase('sealed', 5.5);
    expectCamera(marks.view(5.5).camera, place!);
    expectCamera(marks.view(6.1).camera, wholeView(layout));
  });

  it("keeps the empty page's story on the whole scene", () => {
    const marks = settled({ place: 'Nivel 3' }, false);
    marks.shoot(1, 10);
    expect(marks.view(10.02).flash).toBeGreaterThan(0.8);
    marks.setPhase('sending', 11);
    for (const time of [10.3, 11.4, 12]) {
      expect(marks.view(time).camera).toEqual(wholeView(layout));
    }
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
    const marks = new ReportMarks(layout, false);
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
