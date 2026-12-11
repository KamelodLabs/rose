import { describe, expect, it } from 'vitest';
import { Life, springStep, STILL_LIFE, type Mood, type Pointer } from '../grain-life';

const IDLE: Mood = { attend: 1, wander: 1, breathe: 1, flow: 1 };
const BUSY: Mood = { attend: 0, wander: 0, breathe: 0.8, flow: 3 };

/** Runs a life for `seconds` at 60 frames a second. */
function run(life: Life, seconds: number, mood: Mood, pointer: Pointer | null = null) {
  for (let frame = 0; frame < Math.round(seconds * 60); frame += 1) {
    life.advance(1 / 60, mood, pointer);
  }
}

/** The rings' strengths, as the shader gets them. */
function strengths(life: Life): number[] {
  const packed = life.pose(0, 0).frame.ripple;
  return [1, 3, 5, 7].map((index) => packed[index]!);
}

describe('springStep', () => {
  it('brings a kicked spring back to rest after a bounce', () => {
    let [value, speed] = [0, 1.4];
    let highest = 0;
    let lowest = 0;
    for (let frame = 0; frame < 180; frame += 1) {
      [value, speed] = springStep(value, speed, [90, 7], 1 / 60);
      highest = Math.max(highest, value);
      lowest = Math.min(lowest, value);
    }

    expect(highest).toBeGreaterThan(0.08);
    // It swings back past its rest once before it settles.
    expect(lowest).toBeLessThan(-0.01);
    expect(Math.abs(value)).toBeLessThan(0.002);
  });

  it('stays stable on a slow frame', () => {
    const [value] = springStep(0.1, 0, [300, 11], 0.1);

    expect(Math.abs(value)).toBeLessThan(0.1);
  });
});

describe('Life', () => {
  it('stands still until it is moved on', () => {
    expect(STILL_LIFE.gaze).toEqual([0, 0]);
    expect(STILL_LIFE.offset).toEqual([0, 0]);
    expect(STILL_LIFE.flash).toBe(0);
    expect(STILL_LIFE.turn).toBe(0);
    expect(STILL_LIFE.rough).toBe(0);
    expect(STILL_LIFE.frame.breath).toBe(0.5);
    expect(STILL_LIFE.frame.stretch).toEqual([1, 1]);
    expect(STILL_LIFE.frame.swell).toBe(0);
    expect([...STILL_LIFE.frame.ripple].every((value) => value === 0)).toBe(true);
  });

  it('breathes its halo in as the ball rises and out as it settles', () => {
    const life = new Life();

    expect(life.pose(Math.PI / 2, 1).frame.breath).toBeGreaterThan(0.85);
    expect(life.pose(-Math.PI / 2, 1).frame.breath).toBeLessThan(0.15);
    expect(life.pose(Math.PI / 2, 0).frame.breath).toBe(0.5);
  });

  it('turns the ball round on a key, spreading its halo out and back in as it slows', () => {
    const life = new Life();
    life.hear();
    run(life, 0.25, IDLE);
    const flicked = life.pose(0, 0);

    expect(flicked.turn).toBeGreaterThan(0.2);
    expect(flicked.frame.swell).toBeGreaterThan(0.4);
    expect(flicked.rough).toBeGreaterThan(0);
    // A key sends no ring through the halo and no flash.
    expect(strengths(life)).toEqual([0, 0, 0, 0]);
    expect(flicked.flash).toBe(0);

    run(life, 3, IDLE);
    const settled = life.pose(0, 0);
    expect(settled.frame.swell).toBeLessThan(0.02);
    expect(settled.rough).toBeLessThan(0.03);
    // The flick has run down a fraction of a turn on, and the ball stays there.
    expect(settled.turn).toBeLessThan(Math.PI / 2);
    run(life, 1, IDLE);
    expect(life.pose(0, 0).turn).toBeCloseTo(settled.turn, 2);
  });

  it('keeps turning while keys come, never faster than its cap, with the halo spread', () => {
    const life = new Life();
    // Thirty keys a second, as when a key is held down.
    for (let frame = 0; frame < 120; frame += 1) {
      if (frame % 2 === 0) life.hear();
      life.advance(1 / 60, IDLE, null);
    }
    const before = life.pose(0, 0);
    run(life, 0.1, IDLE);
    const turned = (life.pose(0, 0).turn - before.turn + 2 * Math.PI) % (2 * Math.PI);

    expect(before.frame.swell).toBeGreaterThan(0.95);
    expect(before.frame.swell).toBeLessThanOrEqual(1);
    expect(turned).toBeGreaterThan(0.25);
    expect(turned).toBeLessThan(0.45);
  });

  it('sends a ring out through the halo when poked, at most four at once', () => {
    const life = new Life();
    life.poke();
    run(life, 0.3, IDLE);
    const early = life.pose(0, 0).frame.ripple[0]!;
    run(life, 0.4, IDLE);

    // The ring runs out from the limb and fades as it goes.
    expect(life.pose(0, 0).frame.ripple[0]).toBeGreaterThan(early);
    expect(strengths(life)[0]).toBeGreaterThan(0);
    expect(strengths(life)[0]).toBeLessThan(0.5);
    run(life, 1, IDLE);
    expect(strengths(life)).toEqual([0, 0, 0, 0]);

    for (let poke = 0; poke < 6; poke += 1) life.poke();
    expect(strengths(life).every((strength) => strength > 0)).toBe(true);
  });

  it('brightens for a moment when poked', () => {
    const life = new Life();
    life.poke();

    expect(life.pose(0, 0).flash).toBeGreaterThan(0);
    run(life, 1, IDLE);
    expect(life.pose(0, 0).flash).toBeLessThan(0.01);
  });

  it('hops when poked, squashing first, then settles round and at rest', () => {
    const life = new Life();
    life.poke();
    run(life, 0.05, IDLE);
    const [width, height] = life.pose(0, 0).frame.stretch;

    expect(width).toBeGreaterThan(1);
    expect(height).toBeLessThan(1);
    run(life, 0.1, IDLE);
    expect(life.pose(0, 0).offset[1]).toBeGreaterThan(0.05);
    run(life, 3, IDLE);
    const settled = life.pose(0, 0);
    expect(Math.abs(settled.offset[1])).toBeLessThan(0.005);
    expect(settled.frame.stretch[0]).toBeCloseTo(1, 2);
    expect(settled.frame.stretch[1]).toBeCloseTo(1, 2);
  });

  it('nods when a question is sent: it dips, then comes back', () => {
    const life = new Life();
    life.nod();
    run(life, 0.12, IDLE);

    expect(life.pose(0, 0).offset[1]).toBeLessThan(-0.03);
    expect(strengths(life)[0]).toBeGreaterThan(0.5);
    run(life, 3, IDLE);
    expect(Math.abs(life.pose(0, 0).offset[1])).toBeLessThan(0.005);
  });

  it('looks towards a pointer while it moves, then lets it go', () => {
    const life = new Life();
    const right: Pointer = { at: [5, 2], still: 0, hovers: true };
    run(life, 1, IDLE, right);
    const [yaw, pitch] = life.pose(0, 0).gaze;

    expect(yaw).toBeGreaterThan(0.4);
    expect(pitch).toBeGreaterThan(0.1);
    // The ball leans a little after its gaze.
    expect(life.pose(0, 0).offset[0]).toBeGreaterThan(0.03);

    const left: Pointer = { at: [-5, 0], still: 0, hovers: true };
    run(life, 1, IDLE, left);
    expect(life.pose(0, 0).gaze[0]).toBeLessThan(-0.4);

    // Once the pointer has rested for a while, its gaze is its own again.
    run(life, 4, { ...IDLE, wander: 0 }, { ...left, still: 5 });
    expect(Math.abs(life.pose(0, 0).gaze[0])).toBeLessThan(0.02);
  });

  it('ignores the pointer while it works', () => {
    const life = new Life();
    run(life, 1, BUSY, { at: [5, 0], still: 0, hovers: true });

    expect(life.pose(0, 0).gaze).toEqual([0, 0]);
    expect(life.pose(0, 0).offset).toEqual([0, 0]);
  });

  it('perks up under a hovering pointer, but not under a finger that lifted', () => {
    const hovered = new Life();
    run(hovered, 1, IDLE, { at: [0.2, 0], still: 4, hovers: true });
    const tapped = new Life();
    run(tapped, 1, IDLE, { at: [0.2, 0], still: 4, hovers: false });

    expect(hovered.pose(0, 1).offset[1]).toBeGreaterThan(0.04);
    expect(hovered.pose(0, 1).frame.breath).toBeGreaterThan(0.7);
    expect(tapped.pose(0, 1).offset[1]).toBeCloseTo(0, 3);
  });

  it('glances about on its own when nobody moves, and only when it may wander', () => {
    const wandering = new Life();
    let moved = 0;
    for (let second = 0; second < 30; second += 1) {
      run(wandering, 1, IDLE);
      moved = Math.max(moved, Math.abs(wandering.pose(0, 0).gaze[0]));
    }
    const steady = new Life();
    run(steady, 30, { ...IDLE, wander: 0 });

    expect(moved).toBeGreaterThan(0.1);
    expect(moved).toBeLessThan(0.37);
    expect(steady.pose(0, 0).gaze).toEqual([0, 0]);
  });

  it('drifts its haze out faster as its relief flows faster', () => {
    const calm = new Life();
    run(calm, 2, IDLE);
    const busy = new Life();
    run(busy, 2, BUSY);

    expect(busy.pose(0, 0).frame.drift).toBeGreaterThan(calm.pose(0, 0).frame.drift * 2);
  });
});
