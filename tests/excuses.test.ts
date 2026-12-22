import { describe, expect, it } from 'vitest';
import { ROOM, SPEC, defaultTuning } from '../src/config';
import excuseData from '../src/data/excuses.json';
import { spoken } from '../src/data/lines';
import reviewData from '../src/data/review.json';
import { EXCUSES, complicate } from '../src/game/excuses';
import { writeReview } from '../src/game/review';
import { World, type Controls, type GameEvent } from '../src/game/world';

const DT = 1 / 120;
const idle: Controls = { x: 0, y: 0, flap: false };

/** A shop where the first strike comes at once. He looks again every two seconds. */
function make(change: (t: ReturnType<typeof defaultTuning>) => void = () => {}, random = () => 0) {
  const tuning = defaultTuning();
  Object.assign(tuning.boss, { workMin: 0.5, workMax: 0.5, warning: 0.1, turnTime: 0.1 });
  Object.assign(tuning.customer, { gapMin: 1000, gapMax: 1000 });
  change(tuning);
  return { tuning, world: new World(tuning, random) };
}

function run(world: World, seconds: number, controls: Partial<Controls> = {}, each: () => void = () => {}): GameEvent[] {
  const log: GameEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each();
    world.step(DT, { ...idle, ...controls });
    log.push(...world.takeEvents());
  }
  return log;
}

function until(world: World, done: () => boolean, controls: Partial<Controls> = {}): GameEvent[] {
  const log: GameEvent[] = [];
  for (let i = 0; i < 60 / DT && !done(); i++) log.push(...run(world, DT, controls));
  expect(done()).toBe(true);
  return log;
}

const away = (world: World) => Object.assign(world.moth, { x: ROOM.maxX, y: 1, vx: 0, vy: 0 });
const work = (world: World) => Object.assign(world.moth, { x: world.t.till.x, y: world.t.till.y, vx: 0, vy: 0 });
/** Gets caught, and waits for the excuses. */
function caught(world: World): void {
  until(world, () => (away(world), world.freeze?.moment === 'asking'));
}

describe('excuses', () => {
  it('are offered three at a time, after a pause, for three seconds', () => {
    const { world, tuning } = make();
    expect([tuning.excuse.time, tuning.shift.strikes]).toEqual([3, 3]);
    until(world, () => (away(world), world.freeze !== null));
    expect(world.freeze!.moment).toBe('caught');
    run(world, tuning.excuse.after + 0.05);
    expect(world.freeze!.moment).toBe('asking');
    expect(new Set(world.offered.map((e) => e.id)).size).toBe(3);
    const { time } = world;
    run(world, 2.8);
    expect(world.freeze!.moment).toBe('asking');
    run(world, 0.3);
    expect(world.freeze!.moment).toBe('screaming');
    expect(world.time).toBe(time);
  });

  it('can each be used once a shift', () => {
    const { world } = make((t) => (t.shift.strikes = 9));
    const used: string[] = [];
    for (let i = 0; i < EXCUSES.length; i++) {
      caught(world);
      expect(world.offered).toHaveLength(Math.min(3, EXCUSES.length - i));
      for (const e of world.offered) expect(used).not.toContain(e.id);
      used.push(world.offered[0].id);
      until(world, () => world.freeze?.moment === 'reply', { pick: 0 });
      until(world, () => world.freeze === null);
    }
    expect(new Set(used).size).toBe(EXCUSES.length);
    // Nothing left to say.
    until(world, () => (away(world), world.freeze?.moment === 'screaming'));
    world.reset();
    expect(world.given).toEqual([]);
    expect(world.t).toEqual(defaultTuningLike(world));
  });

  it('change the game until the shift ends, whatever the sliders do', () => {
    const { world, tuning } = make();
    caught(world);
    world.offered = [EXCUSES.find((e) => e.id === 'wing')!];
    until(world, () => world.given.length === 1, { pick: 0 });
    until(world, () => world.freeze === null);
    expect(world.t.moth.thrust).toBeCloseTo(tuning.moth.thrust * 0.7);
    tuning.moth.thrust = 40;
    run(world, 0.1);
    expect(world.t.moth.thrust).toBeCloseTo(28);
    expect(tuning.moth.thrust).toBe(40);
  });

  it('ignore a key pressed too soon, and one with no excuse behind it', () => {
    const { world } = make();
    caught(world);
    run(world, 0.2, { pick: 0 });
    expect(world.given).toEqual([]);
    run(world, 0.5, { pick: 7 });
    expect(world.freeze!.moment).toBe('asking');
  });

  it('are not asked for after the last strike', () => {
    const { world } = make((t) => (t.shift.strikes = 1));
    const log = until(world, () => (away(world), world.result !== null));
    expect(world.result).toBe('strikes');
    expect(log.some((e) => e.type === 'asked')).toBe(false);
  });
});

describe('a scream', () => {
  it('comes when there is no answer, and puts out every candle', () => {
    const { world, tuning } = make();
    caught(world);
    const log = until(world, () => world.freeze === null);
    expect(log.filter((e) => e.type === 'scream')).toHaveLength(1);
    expect(log.filter((e) => e.type === 'reply')).toEqual([{ type: 'reply', excuse: null }]);
    expect(world.candles.some((c) => c.lit)).toBe(false);
    expect(world.blownOut).toBe(5);
    expect(world.given).toEqual([]);
    run(world, tuning.candle.relightAfter + 0.1, {}, () => work(world));
    expect(world.candles.every((c) => c.lit)).toBe(true);
  });
});

describe('complications', () => {
  const quiet = (change: (t: ReturnType<typeof defaultTuning>) => void, random?: () => number) =>
    make((t) => {
      Object.assign(t.boss, { workMin: 30, workMax: 30, warning: 1, turnTime: 0.8 });
      change(t);
    }, random);

  it('the draught pushes away from the window, but not at the till', () => {
    const { world } = quiet((t) => (t.trouble.draught = 15));
    work(world);
    run(world, 2);
    expect(world.atTill).toBe(true);
    Object.assign(world.moth, { x: -2, y: 1 });
    run(world, 2);
    expect(world.moth.x).toBeGreaterThan(-0.5);
  });

  it('the cold sneezes out candles and breaks free, after a warning', () => {
    const { world } = quiet((t) => (t.trouble.sneezeEvery = 7));
    const c = world.candles[3];
    const near = () => Object.assign(world.moth, { x: c.x - 1.2, y: c.y, vx: 0, vy: 0 });
    run(world, 6.05, {}, near);
    expect(world.sneezing).toBe(0);
    run(world, 0.5, {}, near);
    expect(world.sneezing).toBeGreaterThan(0.3);
    until(world, () => (world.sneezing < 0.3 ? true : (near(), false)));
    expect(c.lit).toBe(false);
    run(world, 0.4);
    expect(world.moth.x).toBeLessThan(c.x - 2);
  });

  it('a sneeze is held in at the till while he may be looking', () => {
    const { world } = quiet((t) => {
      Object.assign(t.boss, { workMin: 2, workMax: 2, warning: 1, lookTime: 4 });
      t.trouble.sneezeEvery = 4;
    });
    const log = until(world, () => world.boss.phase === 'returning');
    expect(log.map((e) => e.type)).not.toContain('sneeze');
    expect(world.strikes).toBe(0);
    expect(run(world, 1.2).map((e) => e.type)).toContain('sneeze');
  });

  it('false alarms add silences, but every turn still has its full warning', () => {
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const { world } = quiet((t) => Object.assign(t.boss, { workMin: 6, workMax: 9, falseAlarms: 0.8 }), random);
    let at = 0;
    const phases: { at: number; phase: string }[] = [];
    run(world, 85, {}, () => {
      work(world);
      at += DT;
      if (phases.at(-1)?.phase !== world.boss.phase) phases.push({ at, phase: world.boss.phase });
    });
    const after = (from: string, to: string) => phases.filter((p, i) => p.phase === to && phases[i - 1]?.phase === from);
    expect(after('quiet', 'working').length).toBeGreaterThan(1);
    expect(after('quiet', 'turning').length).toBeGreaterThan(3);
    phases.forEach((p, i) => {
      if (p.phase === 'turning') expect(p.at - phases[i - 1].at).toBeCloseTo(1, 1);
    });
  });
});

describe('the review', () => {
  it('reports what happened', () => {
    const { world } = make((t) => (t.shift.strikes = 1));
    const c = world.candles[1];
    Object.assign(world.boss, { left: 6 });
    run(world, 4, {}, () => Object.assign(world.moth, { x: c.x + 2, y: c.y, vx: 0, vy: 0 }));
    Object.assign(world, { sales: 2, bells: 3 });
    run(world, 0.1, { flap: true }, () => Object.assign(world.moth, { x: c.x + 1.2, y: c.y }));
    until(world, () => (away(world), world.result !== null));
    const { rows, favourite, outcome } = writeReview(world);
    expect(favourite).toBe(1);
    expect(outcome).toMatch(/^1 strike, with Bliss at \d+%$/);
    expect(rows.map((r) => r.value)).toEqual(['2 of 3 customers', '1', reviewData.candles[1], '4 seconds', '1']);
  });

  it('copes with a shift in which nothing happened', () => {
    const { world } = make((t) => (t.shift.length = 1));
    until(world, () => (work(world), world.result !== null));
    const { rows, favourite, outcome } = writeReview(world);
    expect([favourite, outcome]).toEqual([null, 'Sunrise, with Bliss at 0%']);
    expect(rows.map((r) => r.value)).toEqual(['0 of 0 customers', '0', 'None', '0 seconds', '0']);
  });
});

describe('the writing', () => {
  const lines = [
    ...excuseData.asking,
    excuseData.afterScream,
    ...EXCUSES.flatMap((e) => [e.line, e.reply]),
    ...Object.values(reviewData.remarks).flatMap((list) => list.map((r) => r.line)),
    ...Object.values(reviewData.verdict),
  ];

  it('keeps every line under twelve words, with no exclamation marks', () => {
    for (const line of lines) {
      expect(spoken(line).split(/\s+/).length, line).toBeLessThan(12);
      expect(line).not.toContain('!');
    }
  });

  it('only changes values that exist, and changes each by something', () => {
    expect(new Set(EXCUSES.map((e) => e.id)).size).toBe(EXCUSES.length);
    for (const e of EXCUSES) {
      const [before, after] = [defaultTuning(), defaultTuning()];
      complicate(after, before, [e]);
      expect(after, e.id).not.toEqual(before);
    }
    const wrong = { ...EXCUSES[0], complication: { label: '', changes: { 'moth.nonsense': { set: 1 } } } };
    expect(() => complicate(defaultTuning(), defaultTuning(), [wrong])).toThrow('moth.nonsense');
    expect(reviewData.candles).toHaveLength(ROOM.candles);
    expect(SPEC.trouble.draught.value).toBe(0);
  });
});

function defaultTuningLike(world: World) {
  const t = defaultTuning();
  Object.assign(t.boss, { workMin: 0.5, workMax: 0.5, warning: 0.1, turnTime: 0.1 });
  Object.assign(t.customer, { gapMin: 1000, gapMax: 1000 });
  t.shift.strikes = world.t.shift.strikes;
  return t;
}
