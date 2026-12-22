import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defaultTuning, tuning } from '../src/config';
import { World } from '../src/game/world';
import { Mood } from '../src/view/mood';

const DT = 1 / 60;

/** Only the feelings are stepped here. The world is set by hand. */
function scene() {
  const world = new World(tuning, () => 0);
  const mood = new Mood();
  const flame = world.candles[3];
  const feel = (seconds: number, each: () => void = () => {}) => {
    let pats = 0;
    for (let i = 0; i < seconds / DT; i++) {
      each();
      mood.update(world, DT);
      if (mood.patted) pats++;
    }
    return pats;
  };
  const tempt = (distance: number) => Object.assign(world.moth, { x: flame.x - distance, y: flame.y });
  const linger = (seconds: number) => feel(seconds, () => (flame.hold += DT));
  const work = () => Object.assign(world.moth, { x: tuning.till.x, y: tuning.till.y });
  return { world, mood, flame, feel, tempt, linger, work };
}

describe('mood', () => {
  const reset = () => void Object.assign(tuning, defaultTuning());
  beforeEach(reset);
  afterEach(reset);

  it('wants the flame more the longer it stays, and hardly at all from the edge', () => {
    const { mood, tempt, linger } = scene();
    tempt(tuning.flame.touchRadius + 0.1);
    linger(1);
    const soon = mood.craving;
    linger(4);
    expect(soon).toBeGreaterThan(0.2);
    expect(mood.craving).toBeGreaterThan(soon + 0.2);

    const edge = scene();
    edge.tempt(tuning.flame.range - 0.05);
    edge.linger(5);
    expect(edge.mood.craving).toBeLessThan(0.25);
  });

  it('lets the moustache peel off in the time on the slider, right beside a flame', () => {
    const { mood, tempt, linger } = scene();
    tempt(tuning.flame.touchRadius);
    linger(tuning.comedy.peelTime * 0.5);
    expect(mood.peel).toBeCloseTo(0.5, 1);
    linger(tuning.comedy.peelTime * 0.6);
    expect(mood.peel).toBe(1);
  });

  it('presses the moustache back on, once, after leaving', () => {
    const { mood, tempt, linger, work, feel } = scene();
    tempt(tuning.flame.touchRadius);
    linger(3);
    work();
    expect(feel(1.5)).toBe(1);
    expect(mood.peel).toBe(0);
    expect(mood.craving).toBeLessThan(0.05);
  });

  it('only pretends to work while he is turning or looking, and only at the till', () => {
    const { world, mood, work, tempt, feel } = scene();
    work();
    for (const [phase, pretends] of [['working', 0], ['quiet', 0], ['turning', 1], ['looking', 1], ['returning', 0]] as const) {
      world.boss.phase = phase;
      feel(1);
      expect(mood.acting, phase).toBeCloseTo(pretends, 2);
    }
    world.boss.phase = 'looking';
    tempt(1);
    feel(1);
    expect(mood.acting).toBeCloseTo(0, 2);
  });

  it('feels nothing while time stands still', () => {
    const { world, mood, tempt, linger } = scene();
    tempt(1);
    linger(2);
    const { craving, peel } = mood;
    mood.update(world, 0);
    expect([mood.craving, mood.peel]).toEqual([craving, peel]);
  });
});
