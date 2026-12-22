import { describe, expect, it } from 'vitest';
import { ROOM, defaultTuning } from '../src/config';
import { World, type Controls, type GameEvent } from '../src/game/world';

const DT = 1 / 120;
const idle: Controls = { x: 0, y: 0, flap: false };

/** Every wait is exactly the shorter slider, so times can be checked. Candles never bother the moth. */
function make(change: (t: ReturnType<typeof defaultTuning>) => void = () => {}, random = () => 0) {
  const tuning = defaultTuning();
  tuning.flame.range = 0;
  tuning.flame.touchRadius = 0;
  tuning.boss.workMin = 5;
  tuning.customer.gapMin = 1000;
  tuning.customer.gapMax = 1000;
  change(tuning);
  const world = new World(tuning, random);
  return { tuning, world };
}

/** Runs the game and notes when each thing happened, in real seconds from now. */
function run(world: World, seconds: number, each: () => void = () => {}) {
  const log: { at: number; event: GameEvent }[] = [];
  for (let i = 1; i <= Math.round(seconds / DT); i++) {
    each();
    world.step(DT, idle);
    for (const event of world.takeEvents()) log.push({ at: i * DT, event });
  }
  return log;
}

/** From a strike to the shop moving again, when the moth has nothing to say. */
const freezeTime = ({ excuse }: ReturnType<typeof defaultTuning>) => excuse.after + excuse.time + excuse.scream + excuse.reply;

const leave = (world: World) => Object.assign(world.moth, { x: ROOM.maxX, y: 5, vx: 0, vy: 0 });
const comeBack = (world: World, x: number, y: number) => Object.assign(world.moth, { x, y, vx: 0, vy: 0 });

describe('boss', () => {
  it('goes quiet one second before he turns, every time', () => {
    let seed = 5;
    const { world, tuning } = make(undefined, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    expect(tuning.boss.warning).toBe(1);
    const phases = run(world, 88).flatMap((e) => (e.event.type === 'boss' ? [{ at: e.at, phase: e.event.phase }] : []));
    const quiet = phases.filter((p) => p.phase === 'quiet');
    expect(quiet.length).toBeGreaterThan(3);
    for (const q of quiet.filter((q) => q.at < 86)) {
      const turn = phases.find((p) => p.at > q.at)!;
      expect(turn.phase).toBe('turning');
      expect(turn.at - q.at).toBeCloseTo(1, 1);
    }
  });

  it('never falls silent while the moth is tumbling, or just after', () => {
    const { world, tuning } = make();
    run(world, 4.9);
    world.moth.stun = 1;
    const [quiet] = run(world, 6).filter((e) => e.event.type === 'boss');
    expect(quiet.at).toBeCloseTo(1 + tuning.boss.mercy, 1);
    // The usual warning still follows.
    expect(world.boss.phase).not.toBe('working');
  });

  it('gives nothing to a moth at the till', () => {
    const { world } = make();
    run(world, 80);
    expect(world.strikes).toBe(0);
  });

  it('gives one strike a look, and only once he is all the way round', () => {
    const { world, tuning } = make();
    leave(world);
    const before = tuning.boss.workMin + tuning.boss.warning + tuning.boss.turnTime;
    run(world, before - 0.05);
    expect(world.strikes).toBe(0);
    run(world, 0.1);
    expect(world.strikes).toBe(1);
    run(world, freezeTime(tuning) + tuning.boss.turnTime + 1);
    expect(world.strikes).toBe(1);
    expect(world.boss.phase).toBe('working');
  });

  it('also catches a moth that leaves while he is still looking', () => {
    const { world, tuning } = make();
    run(world, tuning.boss.workMin + tuning.boss.warning + tuning.boss.turnTime + 0.5);
    expect(world.boss.phase).toBe('looking');
    expect(world.strikes).toBe(0);
    leave(world);
    run(world, 0.05);
    expect(world.strikes).toBe(1);
  });

  it('stops everything after a strike, until he has had his answer', () => {
    const { world, tuning } = make();
    leave(world);
    run(world, tuning.boss.workMin + tuning.boss.warning + tuning.boss.turnTime + 0.05);
    expect(world.strikes).toBe(1);
    const { time } = world;
    run(world, freezeTime(tuning) - 0.2);
    expect(world.time).toBe(time);
    expect(world.boss.phase).toBe('looking');
    run(world, 0.5);
    expect(world.time).toBeGreaterThan(time);
  });
});

describe('customers', () => {
  const withCustomer = () => make((t) => {
    t.boss.workMin = t.boss.workMax = 40;
    t.customer.gapMin = 3;
  });

  it('ring, and are served by reaching the till in time', () => {
    const { world, tuning } = withCustomer();
    leave(world);
    expect(run(world, 3.1).map((e) => e.event.type)).toEqual(['bell']);
    run(world, 5.7);
    expect(world.customer.waiting).toBe(true);
    comeBack(world, tuning.till.x, tuning.till.y);
    expect(run(world, 0.1).map((e) => e.event.type)).toEqual(['sale']);
    expect(world.sales).toBe(1);
    expect(world.boss.phase).toBe('working');
  });

  it('walk out after six seconds, and the boss turns early, still with his warning', () => {
    const { world, tuning } = withCustomer();
    expect(tuning.customer.patience).toBe(6);
    leave(world);
    const log = run(world, 12);
    const at = (type: string, phase?: string) =>
      log.find((e) => e.event.type === type && (!phase || (e.event.type === 'boss' && e.event.phase === phase)))!.at;
    expect(at('walkedOut') - at('bell')).toBeCloseTo(6, 1);
    expect(at('boss', 'quiet')).toBeCloseTo(at('walkedOut'), 1);
    expect(at('boss', 'turning') - at('boss', 'quiet')).toBeCloseTo(1, 1);
    expect(world.strikes).toBe(1);
    expect(world.sales).toBe(0);
  });
});

describe('the end of a shift', () => {
  it('comes with the third strike, after the pause', () => {
    const { world } = make();
    const log = run(world, 60, () => leave(world));
    const strikes = log.filter((e) => e.event.type === 'strike');
    const over = log.filter((e) => e.event.type === 'over');
    expect(strikes).toHaveLength(3);
    expect(over.map((e) => e.event)).toEqual([{ type: 'over', result: 'strikes' }]);
    expect(over[0].at).toBeGreaterThan(strikes[2].at + 1);
  });

  it('comes at sunrise, after 90 seconds', () => {
    const { world, tuning } = make();
    expect(tuning.shift.length).toBe(90);
    const over = run(world, 100).filter((e) => e.event.type === 'over');
    expect(over.map((e) => e.event)).toEqual([{ type: 'over', result: 'sunrise' }]);
    expect(over[0].at).toBeCloseTo(90, 0);
  });

  it('stops the game until the next shift', () => {
    const { world } = make();
    run(world, 60, () => leave(world));
    const { time } = world;
    expect(run(world, 5)).toEqual([]);
    expect(world.time).toBe(time);
    world.reset();
    expect(world.result).toBeNull();
    expect([world.strikes, world.sales, world.time, world.bliss]).toEqual([0, 0, 0, 0]);
  });
});

describe('the till', () => {
  it('is no place to fill up on Bliss, even next to a flame', () => {
    const tuning = defaultTuning();
    const world = new World(tuning, () => 0);
    const c = world.candles[0];
    const d = Math.hypot(c.x - tuning.till.x, c.y - tuning.till.y);
    const edge = (tuning.till.reach - 0.05) / d;
    comeBack(world, tuning.till.x + (c.x - tuning.till.x) * edge, tuning.till.y + (c.y - tuning.till.y) * edge);
    expect(world.nearestFlame()).not.toBeNull();
    world.step(DT, idle);
    expect(world.bliss).toBe(0);
  });
});
