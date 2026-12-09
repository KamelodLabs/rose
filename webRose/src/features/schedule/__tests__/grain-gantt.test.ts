import { describe, expect, it } from 'vitest';
import type { GrainPalette } from '@/shared/lib/grain-palette';
import {
  curvePoints,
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
  it('paints the bars one after another, traces the curve, holds and dissolves', () => {
    const start = idleScene(0);
    expect(start.rows).toHaveLength(SKETCH.length);
    expect(start.rows.every((row) => row.paint === 0)).toBe(true);
    expect(start.curve).toBe(0);
    expect(start.fade).toBe(1);

    const painting = idleScene(1.5);
    expect(painting.rows[0]?.paint).toBe(1);
    expect(painting.rows.at(-1)?.paint).toBe(0);

    const held = idleScene(8);
    expect(held.rows.every((row) => row.paint === 1)).toBe(true);
    expect(held.curve).toBe(1);
    expect(held.fade).toBe(1);
    expect(idleScene(10.9).fade).toBeLessThan(0.5);
  });

  it('draws each round a little different from the last', () => {
    const round = idleScene(8).rows;
    expect(idleScene(19).rows).not.toEqual(round);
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
    expect(start.rows[0]).toEqual({ from: 0, to: 0.5, critical: true, paint: 1, alpha: 1 });
    // A bar only the program has starts as nothing at its own start.
    expect(start.rows[1]).toEqual({ from: 0.6, to: 0.6, critical: true, paint: 1, alpha: 0 });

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
  it('waits idle, sweeps the sketch while reading, then settles into the program', () => {
    expect(sceneOf({ kind: 'idle' }, 8).scan).toBeNull();

    const reading = sceneOf({ kind: 'reading', since: 2 }, 2.7);
    expect(reading.scan).toBeCloseTo(0.5);
    expect(reading.rows).toEqual(paintedRows(SKETCH));

    const to = stageRows(sampleProgram);
    const settled = sceneOf(
      { kind: 'settling', since: 0, from: [...SKETCH], to, done: () => {} },
      5,
    );
    expect(settled.count).toBe(to.length);
    expect(settled.rows.slice(0, to.length)).toEqual(paintedRows(to));
  });
});

describe('paintStage', () => {
  function frame(ratio = 1): StageCanvas {
    const [width, height] = [200 * ratio, 120 * ratio];
    return { pixels: new Uint8ClampedArray(width * height * 4), width, height, ratio };
  }

  function scene(overrides: Partial<Scene> = {}): Scene {
    return {
      ...sceneOf({ kind: 'idle' }, 8),
      pull: { x: 0, y: 0, strength: 0 },
      time: 8,
      ...overrides,
    };
  }

  function colours(canvas: StageCanvas): Set<string> {
    const seen = new Set<string>();
    for (let index = 0; index < canvas.pixels.length; index += 4) {
      if (canvas.pixels[index + 3] === 0) continue;
      seen.add(Array.from(canvas.pixels.slice(index, index + 3)).join(','));
    }
    return seen;
  }

  it('paints the bars in Racing and Glacial and the curve in Polar, as grain', () => {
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
    paintStage(canvas, scene({ rows: [], count: 1, curve: 0 }), PALETTE);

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
    paintStage(gone, scene({ fade: 0 }), PALETTE);
    expect(colours(gone).size).toBe(0);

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
