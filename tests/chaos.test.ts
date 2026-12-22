import { describe, expect, it } from 'vitest';
import { BLISS_FULL, ROOM, SPEC, defaultTuning } from '../src/config';
import { World } from '../src/game/world';

const DT = 1 / 120;

/** The same "random" numbers every time, so a failure can be found again. */
function numbers(seed: number): () => number {
  let s = seed * 7919 + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Somebody leaning on the keyboard. */
function mash(world: World, random: () => number, seconds: number): void {
  let keys = { x: 0, y: 0 };
  for (let i = 0; i < seconds / DT && !world.result; i++) {
    if (i % 14 === 0) keys = { x: Math.round(random() * 2 - 1), y: Math.round(random() * 2 - 1) };
    world.step(DT, { ...keys, flap: random() < 0.02, pick: random() < 0.01 ? Math.floor(random() * 3) : undefined });
    world.takeEvents();
    const { moth, bliss, strikes } = world;
    for (const v of [moth.x, moth.y, moth.vx, moth.vy, bliss, world.time, world.sneezeIn, world.boss.left])
      if (!Number.isFinite(v)) throw new Error(`Not a number at ${world.time} s`);
    if (moth.x < ROOM.minX || moth.x > ROOM.maxX || moth.y < ROOM.minY || moth.y > ROOM.maxY) throw new Error('Left the shop');
    if (bliss < 0 || bliss > BLISS_FULL || strikes > world.t.shift.strikes) throw new Error('Impossible score');
  }
}

/** The longest a shift can take on the clock on the wall. */
const longest = ({ shift, excuse }: World['t']) =>
  shift.length + shift.strikes * (excuse.after + excuse.time + excuse.scream + excuse.reply + shift.strikePause) + 1;

describe('someone mashing the keyboard', () => {
  it('always gets to the end of the shift', () => {
    const results = new Set<string>();
    for (let seed = 1; seed <= 24; seed++) {
      const random = numbers(seed);
      const world = new World(defaultTuning(), random);
      mash(world, random, longest(world.t));
      expect(world.result, `seed ${seed}`).not.toBeNull();
      results.add(world.result!);
    }
    expect(results.size).toBeGreaterThan(0);
  });

  it('cannot break it with any setting of the sliders', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const random = numbers(seed + 500);
      const tuning = defaultTuning() as Record<string, Record<string, number>>;
      for (const [group, sliders] of Object.entries(SPEC))
        for (const [key, { min, max }] of Object.entries(sliders)) {
          // The ends of the range are where the trouble is.
          const r = random();
          tuning[group][key] = r < 0.2 ? min : r > 0.8 ? max : min + (max - min) * random();
        }
      tuning.shift.length = Math.min(60, tuning.shift.length);
      tuning.shift.strikes = Math.round(tuning.shift.strikes);
      const world = new World(tuning as never, random);
      mash(world, random, longest(world.t));
      expect(world.result, `seed ${seed}`).not.toBeNull();
    }
  });
});
