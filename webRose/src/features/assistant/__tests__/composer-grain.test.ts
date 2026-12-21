import { describe, expect, it } from 'vitest';
import { loudness, transcript } from '@/shared/ui/use-dictation';
import {
  HINT_SHARE,
  hintGrains,
  hintPose,
  motePose,
  RAMP_REST,
  rampAt,
  releaseMotes,
  thinned,
  waveReach,
  type HintGrain,
  type Mote,
  type Pose,
} from '../lib/composer-grain';
import { textGrains, wrapLines, type Mask } from '../lib/text-grain';

/** Every letter 10px wide. */
const measure = (text: string) => text.length * 10;

function pose(): Pose {
  return { dx: 0, dy: 0, alpha: 0, glacial: false };
}

/** A pose's offset and alpha, + 0 so that -0 reads as 0. */
function read({ dx, dy, alpha }: Pose) {
  return { dx: dx + 0, dy: dy + 0, alpha };
}

/** A mask `width` by `height` CSS pixels, all of it covered as much as `cover` (0 to 255). */
function mask(width: number, height: number, cover = 255): Mask {
  return { alpha: new Uint8Array(width * height).fill(cover), width, height };
}

function grain(rest: Partial<HintGrain> = {}): HintGrain {
  return {
    x: 0,
    y: 0,
    along: 0,
    ramp: 0.5,
    fade: 0.5,
    away: [10, -12],
    from: [6, 4],
    lag: 0,
    ...rest,
  };
}

function mote(rest: Partial<Mote> = {}): Mote {
  return {
    x: 100,
    y: 50,
    lag: 0.1,
    life: 0.9,
    rise: 30,
    sway: 0,
    phase: 0,
    pull: 20,
    turn: 0.2,
    fade: 0.5,
    ...rest,
  };
}

describe('wrapLines', () => {
  it('breaks after spaces, as a pre-wrap field does, and keeps each word whole', () => {
    expect(wrapLines('uno dos tres', 70, measure)).toEqual(['uno dos ', 'tres']);
    expect(wrapLines('uno dos tres', 200, measure)).toEqual(['uno dos tres']);
  });

  it('keeps the newlines and breaks inside a word only when it is longer than a line', () => {
    expect(wrapLines('a\nb', 100, measure)).toEqual(['a', 'b']);
    expect(wrapLines('abcdefghij', 40, measure)).toEqual(['abcd', 'efgh', 'ij']);
    expect(wrapLines('', 100, measure)).toEqual(['']);
  });
});

describe('textGrains', () => {
  it('lets the screen’s share of a covered letter through, a CSS pixel a grain', () => {
    expect(textGrains(mask(8, 8), 1)).toHaveLength(64);
    expect(textGrains(mask(8, 8), 0.5)).toHaveLength(32);
    expect(textGrains(mask(8, 8, 0), 1)).toHaveLength(0);
  });

  it('thins a letter’s soft edges more than its body and knows how far along each grain is', () => {
    const soft = textGrains(mask(8, 8, 128), HINT_SHARE).length;
    const body = textGrains(mask(8, 8), HINT_SHARE).length;

    expect(soft).toBeLessThan(body);
    const grains = textGrains(mask(16, 1), 1);
    expect(grains[0]?.along).toBe(0);
    expect(grains.at(-1)?.along).toBe(15 / 16);
  });
});

describe('the hint', () => {
  it('gathers into its letters and lifts away from them, coming and going grain by grain', () => {
    const settled = grain();

    expect(hintPose(settled, 'in', 0, pose()).alpha).toBe(0);
    expect(read(hintPose(settled, 'in', 1, pose()))).toEqual({ dx: 0, dy: 0, alpha: 1 });
    expect(read(hintPose(settled, 'out', 0, pose()))).toEqual({ dx: 0, dy: 0, alpha: 1 });
    expect(read(hintPose(settled, 'out', 1, pose()))).toEqual({ dx: 10, dy: -12, alpha: 0 });
  });

  it('moves the grains at the start of the line first', () => {
    const [start, end] = hintGrains([
      { x: 0, y: 0, along: 0 },
      { x: 100, y: 0, along: 1 },
    ]);

    expect(start!.lag).toBeLessThan(end!.lag);
    expect(hintPose(start!, 'out', 0.3, pose()).dy).toBeLessThan(
      hintPose(end!, 'out', 0.3, pose()).dy,
    );
    // Lifted away, every grain goes up, out of the way of the words coming in.
    expect(start!.away[1]).toBeLessThan(0);
    expect(end!.away[1]).toBeLessThan(0);
  });

  it('runs its Glacial ramp in from the start with focus, and only into its end at rest', () => {
    expect(rampAt(0, 0)).toBe(0);
    expect(rampAt(1, 0)).toBe(1);
    expect(rampAt(0.5, RAMP_REST)).toBe(0);
    expect(rampAt(1, RAMP_REST)).toBeGreaterThan(0);
    expect(rampAt(1, RAMP_REST)).toBeLessThan(1);
  });

  it('lets each grain come and go near its own threshold', () => {
    expect(thinned(0, 0.08)).toBe(0);
    expect(thinned(1, 0.92)).toBe(1);
    expect(thinned(0.5, 0.3)).toBeGreaterThan(thinned(0.5, 0.7));
  });
});

describe('a sent question', () => {
  it('stands as its words, then rises, turns Glacial, thins out and is gone', () => {
    const grain = mote();

    const standing = motePose(grain, 0, pose())!;
    expect(read(standing)).toEqual({ dx: 0, dy: 0, alpha: 1 });
    expect(standing.glacial).toBe(false);
    const rising = motePose(grain, 0.25, pose())!;
    expect(rising.dy).toBeLessThan(0);
    expect(rising.glacial).toBe(false);
    const late = motePose(grain, 0.8, pose())!;
    expect(late.dy).toBeLessThan(rising.dy);
    expect(late.glacial).toBe(true);
    expect(late.dx).toBeGreaterThan(0);
    expect(motePose(grain, 1.0, pose())).toBeNull();
  });

  it('leaves the start first, is drawn towards the middle and keeps at most 14,000 grains', () => {
    const grains = Array.from({ length: 30000 }, (_, i) => ({
      x: i % 300,
      y: 0,
      along: (i % 300) / 300,
    }));
    const motes = releaseMotes(grains, [10, 20], 400);

    expect(motes.length).toBeLessThanOrEqual(14000);
    expect(motes.length).toBeGreaterThan(9000);
    expect(motes.every((one) => one.pull > 0)).toBe(true);
    const [first] = releaseMotes([{ x: 0, y: 0, along: 0 }], [10, 20], 0);
    const [last] = releaseMotes([{ x: 0, y: 0, along: 1 }], [10, 20], 0);
    expect(first!.lag).toBeLessThan(last!.lag);
    expect(first).toMatchObject({ x: 10, y: 20 });
    expect(first!.pull).toBeLessThan(0);
  });
});

describe('the voice', () => {
  it('stands its columns up with the voice, from a line of single dots in silence', () => {
    expect(waveReach(0, 7)).toBe(0);
    expect(waveReach(1, 7)).toBe(7);
    expect(waveReach(0.25, 8)).toBe(4);
    expect(waveReach(4, 7)).toBe(7);
  });

  it('meters silence as nothing and a loud tone as nearly full', () => {
    const silence = new Float32Array(512);
    const tone = Float32Array.from({ length: 512 }, (_, i) => 0.5 * Math.sin(i / 3));

    expect(loudness(silence)).toBe(0);
    expect(loudness(tone)).toBeGreaterThan(0.8);
  });

  it('writes what it hears as one line, final and interim words alike', () => {
    const heard = [[{ transcript: '¿Cuándo llega' }], [{ transcript: ' la cimbra?' }]];

    expect(transcript(heard as unknown as SpeechRecognitionResultList)).toBe(
      '¿Cuándo llega la cimbra?',
    );
  });
});
