import { describe, expect, it } from 'vitest';
import { BLISS_FULL, ROOM, defaultTuning } from '../src/config';
import { World, type Controls, type GameEvent } from '../src/game/world';

const DT = 1 / 120;
const idle: Controls = { x: 0, y: 0, flap: false };

/** A shop with nobody else in it and no sunrise, for testing flight and flames. */
function make() {
  const tuning = defaultTuning();
  tuning.boss.workMin = tuning.boss.workMax = 1e6;
  tuning.customer.gapMin = tuning.customer.gapMax = 1e6;
  tuning.shift.length = 1e6;
  const world = new World(tuning);
  return { tuning, world };
}

function run(world: World, seconds: number, controls: Controls = idle): GameEvent[] {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) world.step(DT, controls);
  return world.takeEvents();
}

/** Put the moth at rest at a distance and angle from a candle. */
function place(world: World, candle: number, distance: number, angle = 0) {
  const c = world.candles[candle];
  Object.assign(world.moth, {
    x: c.x + Math.cos(angle) * distance,
    y: c.y + Math.sin(angle) * distance,
    vx: 0,
    vy: 0,
  });
}

describe('start', () => {
  it('leaves an untouched moth alone, out of range of every flame', () => {
    const { world, tuning } = make();
    run(world, 10);
    expect(world.bliss).toBe(0);
    expect(world.moth.x).toBe(tuning.till.x);
    expect(world.candles.every((c) => c.lit)).toBe(true);
  });
});

describe('Bliss', () => {
  it('fills near a flame, faster when closer', () => {
    const { world, tuning } = make();
    const rates = [2.4, 1.8, 1.2, 0.8].map((d) => {
      place(world, 2, d);
      world.step(DT, idle);
      return world.blissRate;
    });
    expect(rates[0]).toBeGreaterThan(0);
    for (let i = 1; i < rates.length; i++) expect(rates[i]).toBeGreaterThan(rates[i - 1]);
    expect(rates[3]).toBeLessThanOrEqual(tuning.bliss.perSecond);
  });

  it('does not fill from a candle that is out', () => {
    const { world } = make();
    const below = -Math.PI / 2;
    place(world, 2, 1, below);
    world.step(DT, { ...idle, flap: true });
    const before = world.bliss;
    for (let i = 0; i < 60; i++) {
      place(world, 2, 1, below);
      world.step(DT, idle);
    }
    expect(world.candles[2].lit).toBe(false);
    expect(world.bliss).toBe(before);
  });

  it('wins the shift when full, once', () => {
    const { world, tuning } = make();
    tuning.bliss.perSecond = 1000;
    const events: GameEvent[] = [];
    for (let i = 0; i < 120; i++) {
      place(world, 2, 1);
      world.step(DT, idle);
      events.push(...world.takeEvents());
    }
    expect(world.bliss).toBe(BLISS_FULL);
    expect(events.filter((e) => e.type === 'over')).toEqual([{ type: 'over', result: 'bliss' }]);
  });
});

describe('pull', () => {
  const pullAfter = (world: World, seconds: number) => {
    for (let i = 0; i < seconds / DT; i++) {
      place(world, 2, 1.2);
      world.step(DT, idle);
    }
    return world.candles[2].pull;
  };

  it('grows the longer the moth stays, until wings alone cannot leave', () => {
    const { world, tuning } = make();
    const early = pullAfter(world, 0.5);
    const later = pullAfter(world, 2);
    const late = pullAfter(world, 5);
    expect(later).toBeGreaterThan(early);
    expect(late).toBeGreaterThan(tuning.moth.thrust);
    expect(early).toBeLessThan(tuning.moth.thrust);
  });

  it('resets after the moth leaves', () => {
    const { world, tuning } = make();
    pullAfter(world, 4);
    world.moth.x = ROOM.minX;
    run(world, tuning.pull.forgetAfter + 0.1);
    expect(world.candles[2].hold).toBe(0);
  });
});

describe('flap', () => {
  const keys: Controls[] = [
    { x: 0, y: 0, flap: false },
    { x: 1, y: 0, flap: false },
    { x: -1, y: 0, flap: false },
    { x: 0, y: 1, flap: false },
    { x: 0, y: -1, flap: false },
    { x: 1, y: 1, flap: false },
    { x: -1, y: -1, flap: false },
  ];

  /** Every candle, side, distance and held key that fits in the room. */
  function* situations() {
    for (let candle = 0; candle < ROOM.candles; candle++)
      for (let a = 0; a < 24; a++)
        for (const d of [0.65, 1, 1.6, 2.4])
          for (const held of keys) {
            const { world, tuning } = make();
            place(world, candle, d, (a / 24) * Math.PI * 2);
            const { moth } = world;
            if (moth.x < ROOM.minX || moth.x > ROOM.maxX || moth.y < ROOM.minY || moth.y > ROOM.maxY) continue;
            world.candles[candle].hold = 1000;
            const where = `candle ${candle + 1}, angle ${a}/24, distance ${d}, keys ${held.x},${held.y}`;
            yield { world, tuning, candle, held, where };
          }
  }

  it('always breaks free of the strongest pull, from anywhere, without a singe', () => {
    let count = 0;
    for (const { world, tuning, candle, held, where } of situations()) {
      count++;
      world.step(DT, { ...held, flap: true });
      const events = world.takeEvents();
      for (let i = 0; i < (tuning.flap.freeTime - 0.02) / DT; i++) {
        world.step(DT, idle);
        expect(world.candles[candle].pull, where).toBe(0);
      }
      events.push(...world.takeEvents());
      expect(world.candles[candle].hold, where).toBe(0);
      expect(events.some((e) => e.type === 'singed'), where).toBe(false);
      // Free means nothing still holds it. Mostly that is outside the glow, but deep
      // in candle 5's corner there is only room to reach the rim.
      run(world, 0.1);
      expect(world.candles[candle].pull, where).toBeLessThan(tuning.moth.thrust * 0.05);
    }
    expect(count).toBeGreaterThan(2000);
  });

  it('remembers a press made just before it is ready', () => {
    const { world, tuning } = make();
    world.step(DT, { ...idle, flap: true });
    run(world, tuning.flap.cooldown - 0.1);
    world.step(DT, { ...idle, flap: true });
    expect(world.takeEvents().filter((e) => e.type === 'flap')).toHaveLength(0);
    expect(run(world, 0.2).filter((e) => e.type === 'flap')).toHaveLength(1);
  });

  it('blows out only candles inside the small radius', () => {
    const { world, tuning } = make();
    place(world, 2, tuning.flap.gustRadius + 0.1);
    world.step(DT, { ...idle, flap: true });
    expect(world.candles.every((c) => c.lit)).toBe(true);

    const second = make().world;
    place(second, 2, tuning.flap.gustRadius - 0.1);
    second.step(DT, { ...idle, flap: true });
    expect(second.candles.map((c) => c.lit)).toEqual([true, true, false, true, true]);
  });

  it('relights the candle after 8 seconds', () => {
    const { world, tuning } = make();
    expect(tuning.candle.relightAfter).toBe(8);
    place(world, 2, 1);
    world.step(DT, { ...idle, flap: true });
    world.moth.x = ROOM.minX;
    run(world, 7.9);
    expect(world.candles[2].lit).toBe(false);
    run(world, 0.2);
    expect(world.candles[2].lit).toBe(true);
  });
});

describe('touching a flame', () => {
  it('singes the moth and knocks it across the room from every candle', () => {
    for (let candle = 0; candle < ROOM.candles; candle++) {
      const { world, tuning } = make();
      place(world, candle, tuning.flame.touchRadius - 0.05);
      world.step(DT, idle);
      expect(world.takeEvents()).toContainEqual({ type: 'singed', candle });
      const farWall = world.candles[candle].x > 0 ? ROOM.minX : ROOM.maxX;
      let closest = Infinity;
      for (let i = 0; i < tuning.singe.stunTime / DT; i++) {
        world.step(DT, idle);
        closest = Math.min(closest, Math.abs(world.moth.x - farWall));
      }
      expect(closest, `candle ${candle + 1}`).toBeLessThan(0.5);
      expect(world.candles[candle].lit).toBe(true);
    }
  });

  it('happens by itself if the moth just hovers there', () => {
    const { world } = make();
    place(world, 2, 1.5);
    expect(run(world, 4).some((e) => e.type === 'singed')).toBe(true);
  });
});

describe('candle layout', () => {
  it('keeps candles far enough apart that pulls do not cancel out', () => {
    const { candles } = make().world;
    for (const a of candles)
      for (const b of candles) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(3.6);
    expect(new Set(candles.map((c) => c.y)).size).toBe(candles.length);
  });
});

describe('room', () => {
  it('never lets the moth out', () => {
    const { world } = make();
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let held = idle;
    for (let i = 0; i < 60 / DT; i++) {
      if (i % 20 === 0) held = { x: Math.round(random() * 2 - 1), y: Math.round(random() * 2 - 1), flap: random() < 0.3 };
      world.step(DT, held);
      expect(world.moth.x).toBeGreaterThanOrEqual(ROOM.minX);
      expect(world.moth.x).toBeLessThanOrEqual(ROOM.maxX);
      expect(world.moth.y).toBeGreaterThanOrEqual(ROOM.minY);
      expect(world.moth.y).toBeLessThanOrEqual(ROOM.maxY);
    }
  });
});
