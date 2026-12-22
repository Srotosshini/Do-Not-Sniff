import { describe, expect, it } from 'vitest';
import { defaultTuning } from '../src/config';
import { Lessons } from '../src/game/lessons';
import { World } from '../src/game/world';

const DT = 1 / 120;

function start(change: (t: ReturnType<typeof defaultTuning>) => void = () => {}) {
  const tuning = defaultTuning();
  tuning.boss.workMin = tuning.boss.workMax = 5;
  tuning.customer.gapMin = tuning.customer.gapMax = 1000;
  change(tuning);
  const world = new World(tuning, () => 0);
  const lessons = new Lessons();
  let now = lessons.now(world);
  /** Holds the moth still at a spot, so only the lessons are being tested. */
  const stay = (seconds: number, x: number, y: number, flap = false) => {
    for (let i = 0; i < seconds / DT; i++) {
      Object.assign(world.moth, { x, y, vx: 0, vy: 0 });
      world.step(DT, { x: 0, y: 0, flap: flap && i === 0 });
      for (const e of world.takeEvents()) lessons.see(e);
      now = lessons.now(world);
    }
    return now;
  };
  return { world, tuning, lessons, stay };
}

const FAR = [0, 6.9] as const;

describe('prompts for a new player', () => {
  it('sends them back to the till until they have made it once', () => {
    const { world, tuning, lessons, stay } = start((t) => (t.flame.range = 0));
    const { x, y } = tuning.till;
    expect(stay(4.5, ...FAR).hush).toBeNull();
    expect(stay(0.8, ...FAR).hush).toBe('go');
    expect(stay(1.5, x, y).hush).toBe('stay');
    expect(stay(3.5, x, y).hush).toBeNull();
    expect(world.strikes).toBe(0);
    expect(lessons.learned.has('hush')).toBe(true);
  });

  it('does not count being caught, or never having left, as knowing how', () => {
    const lucky = start((t) => (t.flame.range = 0));
    lucky.stay(12, lucky.tuning.till.x, lucky.tuning.till.y);
    expect(lucky.lessons.learned.has('hush')).toBe(false);
    const caught = start((t) => (t.flame.range = 0));
    caught.stay(20, ...FAR);
    expect(caught.world.strikes).toBeGreaterThan(0);
    expect(caught.lessons.learned.has('hush')).toBe(false);
  });

  it('shows Space only while a flame is winning, and never again after a flap got free', () => {
    const { world, lessons, stay } = start();
    const { x, y } = world.candles[1];
    expect(stay(0.1, x, y + 1.1).flap).toBe(false);
    expect(stay(3, x, y + 1.1).flap).toBe(true);
    stay(0.05, x, y + 1.1, true);
    expect(lessons.learned.has('flap')).toBe(true);
  });

  it('points at a waiting customer until one is served', () => {
    const { tuning, lessons, stay } = start((t) => {
      t.flame.range = 0;
      t.customer.gapMin = t.customer.gapMax = 2;
    });
    expect(stay(2.5, ...FAR).bell).toBe(true);
    expect(stay(0.1, tuning.till.x, tuning.till.y).bell).toBe(false);
    expect(lessons.learned.has('bell')).toBe(true);
  });
});
