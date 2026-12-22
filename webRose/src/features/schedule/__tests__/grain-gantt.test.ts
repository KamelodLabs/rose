import { describe, expect, it } from 'vitest';
import type { GrainPalette } from '@/shared/lib/grain-palette';
import {
  curvePoints,
  idlePlan,
  idleScene,
  mountGrainGantt,
  paintedRows,
  paintStage,
  sceneOf,
  settleRows,
  SKETCH,
  stageRows,
  type Scene,
  type StageCanvas,
} from '../lib/grain-gantt';
import type { WorkProgram } from '../model/program';
import { sampleProgram } from './program-fixture';

const PALETTE: GrainPalette = {
  polar: [230, 236, 245],
  glacial: [90, 170, 220],
  racing: [230, 60, 40],
};

describe('stageRows', () => {
  it('lays a program’s activities across the calendar, critical ones marked', () => {
    expect(stageRows(sampleProgram)).toEqual([
      { from: 0, to: 6 / 40, critical: true },
      { from: 6 / 40, to: 30 / 40, critical: true },
      { from: 30 / 40, to: 38 / 40, critical: false },
    ]);
  });

  it('picks at most `max` bars, evenly, keeping the first and the last', () => {
    const [first] = sampleProgram.activities;
    if (!first) throw new Error('fixture changed');
    const long: WorkProgram = {
      ...sampleProgram,
      calendar: { ...sampleProgram.calendar, totalDays: 30 },
      activities: Array.from({ length: 30 }, (_, index) => ({
        ...first,
        id: `act-${index}`,
        startDay: index + 1,
        durationDays: 1,
      })),
    };
    const rows = stageRows(long, 4);
    expect(rows).toHaveLength(4);
    expect(rows[0]?.from).toBe(0);
    expect(rows[3]?.from).toBeCloseTo(29 / 30);
  });
});

describe('idleScene', () => {
  const plan = idlePlan(2);
  const held = plan.holdEnd - 0.5;

  it('has the cranes set the bars one by one, then traces the curve, holds and dissolves', () => {
    const start = idleScene(0);
    expect(start.rows).toHaveLength(SKETCH.length);
    expect(start.rows.every((row) => row.alpha === 0)).toBe(true);
    expect(start.site.lifts).toEqual([null, null]);
    expect(start.curve).toBe(0);
    expect(start.fade).toBe(1);

    // The left crane takes the first bar, and has it in the air before it lands.
    const lifting = idleScene(1);
    expect(lifting.site.lifts[0]).toEqual({ row: 0, t: expect.closeTo(0.25, 2) });
    expect(lifting.rows[0]?.alpha).toBe(0);
    expect(idleScene(0.3 + 0.75 * plan.seconds).rows[0]?.alpha).toBe(1);

    const built = idleScene(held);
    expect(built.rows.every((row) => row.alpha === 1)).toBe(true);
    expect(built.site.lifts).toEqual([null, null]);
    expect(built.curve).toBe(1);
    expect(built.fade).toBe(1);
    expect(idleScene(plan.holdEnd + 0.9).fade).toBeLessThan(0.5);
  });

  it('shares the bars between the cranes by side, and lands them all before the curve', () => {
    const sides = plan.lifts.map((lift) => lift.crane);
    expect(sides).toEqual([0, 0, 0, 0, 1, 1, 1]);
    for (const crane of [0, 1]) {
      const starts = plan.lifts.filter((lift) => lift.crane === crane).map((lift) => lift.start);
      // One bar at a time: each lift starts once the crane is back from the last.
      starts
        .slice(1)
        .forEach((start, index) =>
          expect(start - (starts[index] ?? 0)).toBeGreaterThanOrEqual(plan.seconds),
        );
    }
    expect(plan.curveStart).toBeGreaterThan(Math.max(...plan.lifts.map((lift) => lift.start)));
    // A single crane takes every bar.
    expect(idlePlan(1).lifts.every((lift) => lift.crane === 0)).toBe(true);
    expect(idleScene(1, 1).site.lifts).toHaveLength(1);
  });

  it('builds each round a little different from the last', () => {
    const round = idleScene(held).rows;
    expect(idleScene(held + plan.cycle).rows).not.toEqual(round);
    // Nudged, never far from the sketch.
    round.forEach((row, index) =>
      expect(Math.abs(row.from - (SKETCH[index]?.from ?? 0))).toBeLessThanOrEqual(0.02),
    );
  });
});

describe('settleRows', () => {
  const from = [{ from: 0, to: 0.5, critical: true }];
  const to = [
    { from: 0.2, to: 0.4, critical: false },
    { from: 0.6, to: 0.9, critical: true },
  ];

  it('moves the bars both have and grows those only the program has', () => {
    const start = settleRows(from, to, 0);
    expect(start.count).toBe(1);
    expect(start.rows[0]).toEqual({ from: 0, to: 0.5, critical: true, alpha: 1 });
    // A bar only the program has starts as nothing at its own start.
    expect(start.rows[1]).toEqual({ from: 0.6, to: 0.6, critical: true, alpha: 0 });

    const end = settleRows(from, to, 1);
    expect(end.count).toBe(2);
    expect(end.rows).toEqual(paintedRows(to));
  });

  it('fades the bars the program does not have', () => {
    const gone = settleRows(to, from, 1);
    expect(gone.rows[1]?.alpha).toBe(0);
    expect(gone.count).toBe(1);
  });
});

describe('curvePoints', () => {
  it('rises from nothing to everything done across the ten periods', () => {
    const points = curvePoints(paintedRows(SKETCH));
    expect(points).toHaveLength(11);
    expect(points[0]).toBe(0);
    expect(points[10]).toBeCloseTo(1);
    expect(points.every((point, index) => index === 0 || point >= (points[index - 1] ?? 0))).toBe(
      true,
    );
    // With no bars, a straight line.
    expect(curvePoints([])[5]).toBeCloseTo(0.5);
  });
});

describe('sceneOf', () => {
  const read = { since: 2, drop: { x: 300, y: 90 } };

  it('waits idle, sweeps the sketch while reading, then settles into the program', () => {
    expect(sceneOf({ kind: 'idle' }, 8).scan).toBeNull();

    const reading = sceneOf({ kind: 'reading', read }, 2.7);
    expect(reading.scan).toBeCloseTo(0.5);
    expect(reading.rows).toEqual(paintedRows(SKETCH));
    // The file hangs from a hook, taken from where it was dropped.
    expect(reading.site.sheet).toEqual({ t: expect.closeTo(0.7), from: { x: 300, y: 90 } });

    const to = stageRows(sampleProgram);
    const settling = { kind: 'settling' as const, since: 3, read, from: [...SKETCH], to };
    const halfway = sceneOf({ ...settling, done: () => {} }, 3.3);
    expect(halfway.site.presence).toBeGreaterThan(0);
    expect(halfway.site.presence).toBeLessThan(1);
    const settled = sceneOf({ ...settling, done: () => {} }, 5);
    expect(settled.count).toBe(to.length);
    expect(settled.rows.slice(0, to.length)).toEqual(paintedRows(to));
    // The site has faded away by then.
    expect(settled.site.presence).toBe(0);
  });
});

describe('paintStage', () => {
  function frame(ratio = 1): StageCanvas {
    const [width, height] = [200 * ratio, 120 * ratio];
    return { pixels: new Uint8ClampedArray(width * height * 4), width, height, ratio };
  }

  const held = idlePlan(1).holdEnd - 0.5;

  function scene(overrides: Partial<Scene> = {}): Scene {
    return {
      ...sceneOf({ kind: 'idle' }, held, 1),
      pull: { x: 0, y: 0, strength: 0 },
      time: held,
      ...overrides,
    };
  }

  const away = { lifts: [], sheet: null, presence: 0 };

  function colours(canvas: StageCanvas): Set<string> {
    const seen = new Set<string>();
    for (let index = 0; index < canvas.pixels.length; index += 4) {
      if (canvas.pixels[index + 3] === 0) continue;
      seen.add(Array.from(canvas.pixels.slice(index, index + 3)).join(','));
    }
    return seen;
  }

  it('paints the bars in Racing and Glacial and the curve and the cranes in Polar, as grain', () => {
    const canvas = frame();
    paintStage(canvas, scene(), PALETTE);

    expect(colours(canvas)).toEqual(new Set(['230,236,245', '90,170,220', '230,60,40']));
    const lit = canvas.pixels.filter((_, index) => index % 4 === 3 && canvas.pixels[index] !== 0);
    // Grain: well short of every dot lit.
    expect(lit.length).toBeLessThan((canvas.width * canvas.height) / 2);
  });

  it('draws every period close of the grid, whatever column it falls on', () => {
    // 17 pixels between closes: most of them fall on columns the dither would leave dark.
    const canvas: StageCanvas = {
      pixels: new Uint8ClampedArray(210 * 120 * 4),
      width: 210,
      height: 120,
      ratio: 1,
    };
    paintStage(canvas, scene({ rows: [], count: 1, curve: 0, site: away }), PALETTE);

    const columns = new Set<number>();
    // Above the base line, only the period lines are lit.
    for (let y = 0; y < canvas.height - 20; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        if (canvas.pixels[(y * canvas.width + x) * 4 + 3] !== 0) columns.add(x);
      }
    }
    expect(columns.size).toBe(11);
    expect([...columns].every((x) => x % 4 === 0)).toBe(true);
  });

  it('paints nothing once it has dissolved, and a dot per CSS pixel on dense screens', () => {
    const gone = frame();
    paintStage(gone, scene({ fade: 0, site: away }), PALETTE);
    expect(colours(gone).size).toBe(0);
    // The program dissolves; the cranes stay, and the beams stacked by them.
    const cranes = frame();
    paintStage(cranes, scene({ fade: 0 }), PALETTE);
    expect(colours(cranes).has('230,236,245')).toBe(true);
    expect(colours(cranes).has('90,170,220')).toBe(true);

    const dense = frame(2);
    paintStage(dense, scene(), PALETTE);
    // Odd device rows sit between CSS pixels: they stay dark.
    const row = dense.pixels.slice(dense.width * 4, dense.width * 8);
    expect(row.every((value) => value === 0)).toBe(true);
  });
});

describe('mountGrainGantt', () => {
  it('stays out of the way where there is no canvas to draw on', () => {
    expect(mountGrainGantt(document.createElement('canvas'))).toBeNull();
  });
});
