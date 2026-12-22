import { BLISS_FULL, ROOM, type Tuning } from '../config';
import { Boss, type BossPhase } from './boss';
import { Customer } from './customer';
import { EXCUSES, complicate, type Excuse } from './excuses';

/**
 * The rules of the game, with no rendering in them. The view reads this state
 * and reacts to the events; nothing here knows that Three.js exists.
 */

export interface Controls {
  /** -1 to 1 on each axis. */
  x: number;
  y: number;
  /** True only on the step in which Space went down. */
  flap: boolean;
  /** Which excuse was picked on this step, counting from the left. */
  pick?: number;
}

export interface Candle {
  x: number;
  y: number;
  lit: boolean;
  /** Seconds until it relights, while out. */
  relightIn: number;
  /** Seconds the moth has spent near this flame. Drives the growing pull. */
  hold: number;
  /** Seconds since the moth was last in range. */
  awayFor: number;
  /** Pull on the moth right now. */
  pull: number;
  /** Seconds the moth has spent in this glow over the whole shift. */
  stared: number;
}

export interface Moth {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds of tumbling left after a singe. */
  stun: number;
  /** Seconds left in which no flame pulls. */
  pullFree: number;
  /** Seconds left in which no flame singes. */
  touchFree: number;
  flapCooldown: number;
  /** Seconds for which a press of Space is still waiting to be used. */
  flapAsked: number;
}

export type GameEvent =
  | { type: 'flap'; x: number; y: number }
  | { type: 'blownOut'; candle: number }
  | { type: 'relit'; candle: number }
  | { type: 'singed'; candle: number }
  | { type: 'bounced'; speed: number }
  | { type: 'boss'; phase: BossPhase }
  | { type: 'strike'; count: number }
  | { type: 'asked' }
  | { type: 'excuse'; excuse: Excuse }
  | { type: 'scream' }
  | { type: 'reply'; excuse: Excuse | null }
  | { type: 'sneeze'; x: number; y: number }
  | { type: 'bell' }
  | { type: 'sale' }
  | { type: 'walkedOut' }
  | { type: 'over'; result: Result };

/** How a shift ends: Bliss filled, too many strikes, or the sun came up first. */
export type Result = 'bliss' | 'strikes' | 'sunrise';

/**
 * What happens while the shop stands still after a strike. The boss looks, then
 * waits for an excuse, or a scream if none comes, and has the last word.
 */
export interface Freeze {
  moment: 'caught' | 'asking' | 'screaming' | 'reply';
  /** Seconds left of this moment. */
  left: number;
  /** Seconds since this moment began, and since the strike. */
  since: number;
  sinceStrike: number;
  answer: Excuse | null;
}

const OFFERS = 3;
/** A key pressed the instant the excuses appear was meant for flying. */
const SETTLE = 0.25;
const SKIP_AFTER = 0.5;

export class World {
  time = 0;
  bliss = 0;
  /** Bliss per second right now. */
  blissRate = 0;
  strikes = 0;
  sales = 0;
  bells = 0;
  blownOut = 0;
  /** Set after a strike. Nothing in the shop moves until it is over. */
  freeze: Freeze | null = null;
  /** The excuses to choose from, left to right. */
  offered: Excuse[] = [];
  /** Excuses used this shift. Their complications last until sunrise. */
  given: Excuse[] = [];
  /** Seconds until the next sneeze, for a moth that said it has a cold. */
  sneezeIn = 0;
  /** Set once, when the shift ends. */
  result: Result | null = null;
  moth!: Moth;
  boss!: Boss;
  customer!: Customer;
  candles: Candle[] = [];

  private events: GameEvent[] = [];

  /** The values in force right now: the sliders, plus whatever the excuses have changed. */
  readonly t: Tuning;

  constructor(
    private readonly sliders: Tuning,
    private readonly random: () => number = Math.random,
    private readonly excuses: Excuse[] = EXCUSES,
  ) {
    this.t = structuredClone(sliders);
    this.reset();
  }

  reset(): void {
    this.time = 0;
    this.bliss = 0;
    this.blissRate = 0;
    this.strikes = 0;
    this.sales = 0;
    this.bells = 0;
    this.blownOut = 0;
    this.freeze = null;
    this.offered = [];
    this.given = [];
    this.updateTuning();
    this.sneezeIn = this.t.trouble.sneezeEvery;
    this.result = null;
    // The moth starts the shift at the till, where it should be.
    this.moth = freshMoth(this.t.till.x, this.t.till.y);
    this.boss = new Boss(this.t, this.random);
    this.customer = new Customer(this.t, this.random);
    this.candles = Array.from({ length: ROOM.candles }, () => ({
      x: 0,
      y: 0,
      lit: true,
      relightIn: 0,
      hold: 0,
      awayFor: Infinity,
      pull: 0,
      stared: 0,
    }));
    this.events = [];
    this.placeCandles();
  }

  /** Everything that happened since the last call. */
  takeEvents(): GameEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  get atTill(): boolean {
    const { till } = this.t;
    return Math.hypot(this.moth.x - till.x, this.moth.y - till.y) < till.reach;
  }

  /** True while he may be about to see the moth. */
  get watched(): boolean {
    return this.boss.phase === 'quiet' || this.boss.phase === 'turning' || this.boss.phase === 'looking';
  }

  /** Push from the draught right now, always away from the window. */
  get wind(): number {
    const { draught, gustEvery } = this.t.trouble;
    return draught * (0.25 + 0.75 * Math.max(0, Math.sin((this.time / gustEvery) * Math.PI * 2)));
  }

  /** 0 to 1 as a sneeze builds. */
  get sneezing(): number {
    const { sneezeEvery, sneezeWarning } = this.t.trouble;
    return sneezeEvery > 0 ? Math.max(0, 1 - this.sneezeIn / sneezeWarning) : 0;
  }

  /** Call when a slider may have moved while the game was not running. */
  updateTuning(): void {
    complicate(this.t, this.sliders, this.given);
  }

  /** Seconds until sunrise. */
  get remaining(): number {
    return Math.max(0, this.t.shift.length - this.time);
  }

  /** The lit flame pulling hardest, or null when nothing is. */
  strongestPull(): Candle | null {
    let best: Candle | null = null;
    for (const c of this.candles) if (c.pull > (best?.pull ?? 0)) best = c;
    return best;
  }

  /** The closest lit flame in glow range, or null. */
  nearestFlame(): { candle: Candle; index: number; distance: number } | null {
    let best: { candle: Candle; index: number; distance: number } | null = null;
    this.candles.forEach((candle, index) => {
      if (!candle.lit) return;
      const distance = this.distanceTo(candle);
      if (distance < this.t.flame.range && distance < (best?.distance ?? Infinity)) best = { candle, index, distance };
    });
    return best;
  }

  step(dt: number, controls: Controls): void {
    if (this.result) return;
    this.updateTuning();
    if (this.freeze) {
      this.stepFreeze(this.freeze, dt, controls);
      return;
    }
    const { t, moth } = this;
    this.time += dt;
    this.placeCandles();
    this.relightCandles(dt);

    const wasStunned = moth.stun > 0;
    moth.stun = Math.max(0, moth.stun - dt);
    moth.pullFree = Math.max(0, moth.pullFree - dt);
    moth.touchFree = Math.max(0, moth.touchFree - dt);
    moth.flapCooldown = Math.max(0, moth.flapCooldown - dt);
    if (wasStunned && moth.stun === 0) {
      moth.pullFree = Math.max(moth.pullFree, t.singe.grace);
      moth.touchFree = Math.max(moth.touchFree, t.singe.grace);
    }
    const stunned = moth.stun > 0;

    if (controls.flap) moth.flapAsked = Math.max(dt, t.flap.buffer);
    if (moth.flapAsked > 0 && !stunned && moth.flapCooldown === 0) this.flap(controls);
    moth.flapAsked = Math.max(0, moth.flapAsked - dt);
    this.stepSneeze(dt, stunned);

    let ax = 0;
    let ay = 0;
    if (!stunned) {
      const length = Math.hypot(controls.x, controls.y);
      if (length > 0) {
        const scale = t.moth.thrust / Math.max(1, length);
        ax += controls.x * scale;
        ay += controls.y * scale;
      }
      // The counter is out of the wind, so nobody is blown away from the till while watched.
      if (!this.atTill) ax += this.wind;
    }

    for (const c of this.candles) {
      this.updatePull(c, dt, stunned);
      if (c.pull === 0) continue;
      const d = this.distanceTo(c) || 1e-6;
      ax += ((c.x - moth.x) / d) * c.pull;
      ay += ((c.y - moth.y) / d) * c.pull;
    }

    const decay = Math.exp(-(stunned ? t.singe.drag : t.moth.drag) * dt);
    moth.vx = (moth.vx + ax * dt) * decay;
    moth.vy = (moth.vy + ay * dt) * decay;
    moth.x += moth.vx * dt;
    moth.y += moth.vy * dt;
    this.stayInRoom(stunned ? t.singe.bounce : t.moth.bounce);

    this.fillBliss(dt, stunned);
    if (!stunned && moth.touchFree === 0) this.checkTouch();

    if (this.bliss >= BLISS_FULL) this.end('bliss');
    else if (this.remaining === 0) this.end('sunrise');
    else {
      this.stepCustomer(dt);
      this.stepBoss(dt);
    }
  }

  private end(result: Result): void {
    this.result = result;
    this.events.push({ type: 'over', result });
  }

  private stepCustomer(dt: number): void {
    const news = this.customer.step(dt, this.atTill);
    if (!news) return;
    this.events.push({ type: news });
    if (news === 'bell') this.bells++;
    if (news === 'sale') this.sales++;
    if (news === 'walkedOut') this.tell(this.boss.interrupt());
  }

  private stepBoss(dt: number): void {
    // Nobody should be caught because of a silence they could do nothing about.
    const { mercy } = this.t.boss;
    if (mercy > 0 && this.moth.stun > 0) this.boss.humOn(this.moth.stun + mercy);
    this.tell(this.boss.step(dt));
    if (this.boss.phase !== 'looking' || this.atTill) return;
    // One strike a look: he turns back to the desk after it.
    this.strikes++;
    const last = this.strikes >= this.t.shift.strikes;
    this.offered = last ? [] : this.pickExcuses();
    this.freeze = { moment: 'caught', left: last ? this.t.shift.strikePause : this.t.excuse.after, since: 0, sinceStrike: 0, answer: null };
    this.events.push({ type: 'strike', count: this.strikes });
  }

  private pickExcuses(): Excuse[] {
    const unused = this.excuses.filter((e) => !this.given.includes(e));
    const picked: Excuse[] = [];
    while (picked.length < OFFERS && unused.length > 0) picked.push(...unused.splice(Math.floor(this.random() * unused.length), 1));
    return picked;
  }

  private stepFreeze(freeze: Freeze, dt: number, controls: Controls): void {
    const { excuse } = this.t;
    freeze.left -= dt;
    freeze.since += dt;
    freeze.sinceStrike += dt;
    const next = (moment: Freeze['moment'], left: number) => Object.assign(freeze, { moment, left, since: 0 });
    const reply = (answer: Excuse | null) => {
      next('reply', excuse.reply);
      freeze.answer = answer;
      this.events.push({ type: 'reply', excuse: answer });
    };

    if (freeze.moment === 'asking') {
      const chosen = freeze.since > SETTLE && controls.pick !== undefined ? this.offered[controls.pick] : undefined;
      if (chosen) {
        this.given.push(chosen);
        this.updateTuning();
        this.sneezeIn = Math.max(this.sneezeIn, this.t.trouble.sneezeEvery);
        this.events.push({ type: 'excuse', excuse: chosen });
        reply(chosen);
        return;
      }
    }
    // Louder and louder: the flames go out from the moth outwards.
    if (freeze.moment === 'screaming') this.blowOut((freeze.since / (excuse.scream * 0.7)) * excuse.screamReach, excuse.screamReach);
    if (freeze.moment === 'reply' && controls.flap && freeze.since > SKIP_AFTER) freeze.left = 0;
    if (freeze.left > 0) return;

    if (freeze.moment === 'caught' && this.strikes >= this.t.shift.strikes) {
      this.freeze = null;
      this.end('strikes');
    } else if (freeze.moment === 'caught' && this.offered.length > 0) {
      next('asking', excuse.time);
      this.events.push({ type: 'asked' });
    } else if (freeze.moment === 'caught' || freeze.moment === 'asking') {
      next('screaming', excuse.scream);
      this.events.push({ type: 'scream' });
    } else if (freeze.moment === 'screaming') {
      reply(null);
    } else {
      this.freeze = null;
      this.tell(this.boss.lookAway());
      // A moment to find the keys again before the flame does.
      this.moth.pullFree = Math.max(this.moth.pullFree, this.t.singe.grace);
      this.moth.touchFree = Math.max(this.moth.touchFree, this.t.singe.grace);
    }
  }

  /** Builds up, then goes off like a flap that nobody asked for. */
  private stepSneeze(dt: number, stunned: boolean): void {
    const { sneezeEvery, sneezeWarning } = this.t.trouble;
    if (sneezeEvery === 0) return;
    // Held in while tumbling, and while pretending to work.
    const held = stunned || (this.atTill && this.watched);
    this.sneezeIn = Math.max(this.sneezeIn - dt, held ? sneezeWarning : 0);
    if (this.sneezeIn > 0) return;
    this.sneezeIn = sneezeEvery;
    const { x, y } = this.moth;
    const caught = this.gripping();
    this.gust(caught ? this.escapeAngle(caught, STILL) : Math.PI * (0.2 + 0.6 * this.random()));
    this.events.push({ type: 'sneeze', x, y });
  }

  /** Puts out every flame within `radius`, and never beyond `most`. */
  private blowOut(radius: number, most = radius): void {
    this.candles.forEach((c, i) => {
      if (!c.lit || this.distanceTo(c) > Math.min(radius, most)) return;
      c.lit = false;
      c.hold = c.pull = 0;
      c.relightIn = this.t.candle.relightAfter;
      this.blownOut++;
      this.events.push({ type: 'blownOut', candle: i });
    });
  }

  private tell(phase: BossPhase | null): void {
    if (phase) this.events.push({ type: 'boss', phase });
  }

  private placeCandles(): void {
    const l = this.t.layout as Record<string, number>;
    this.candles.forEach((c, i) => {
      c.x = l[`x${i + 1}`];
      c.y = l[`y${i + 1}`];
    });
  }

  private distanceTo(c: Candle): number {
    return Math.hypot(c.x - this.moth.x, c.y - this.moth.y);
  }

  private relightCandles(dt: number): void {
    this.candles.forEach((c, i) => {
      if (c.lit) return;
      c.relightIn -= dt;
      if (c.relightIn > 0) return;
      c.relightIn = 0;
      c.lit = true;
      c.hold = 0;
      this.events.push({ type: 'relit', candle: i });
    });
  }

  /** How hard a flame pulls at the moth's current spot, given how long it has stayed. */
  private pullFrom(c: Candle): number {
    const { t } = this;
    const d = this.distanceTo(c);
    if (!c.lit || d >= t.flame.range) return 0;
    const strength = Math.min(t.pull.max, t.pull.start + t.pull.growth * c.hold);
    return strength * (1 - d / t.flame.range) ** t.pull.falloff;
  }

  private updatePull(c: Candle, dt: number, stunned: boolean): void {
    const { t, moth } = this;
    const d = this.distanceTo(c);
    c.pull = 0;
    if (c.lit && !stunned && d < t.flame.range) {
      c.awayFor = 0;
      c.stared += dt;
      if (moth.pullFree > 0) {
        c.hold = 0;
        return;
      }
      c.hold += dt;
      c.pull = this.pullFrom(c);
      return;
    }
    c.awayFor += dt;
    if (!c.lit || stunned || c.awayFor >= t.pull.forgetAfter) c.hold = 0;
  }

  /**
   * A flap always breaks free: it replaces the moth's velocity, points away from
   * the flame that holds it hardest whatever keys are held, and turns all pull
   * off for a moment. Out in the open it is a dash along the keys, or upwards.
   */
  private flap(controls: Controls): void {
    const { moth } = this;
    const caught = this.gripping();
    const idle = controls.x === 0 && controls.y === 0;
    const angle = caught ? this.escapeAngle(caught, controls) : idle ? Math.PI / 2 : Math.atan2(controls.y, controls.x);
    this.events.push({ type: 'flap', x: moth.x, y: moth.y });
    this.gust(angle);
  }

  /** The lit flame with the best grip, or null. Not simply the nearest: between two, the older hold is the one to escape. */
  private gripping(): Candle | null {
    const best = this.candles.reduce((a, b) => (this.pullFrom(b) > this.pullFrom(a) ? b : a));
    return this.pullFrom(best) > 0 ? best : null;
  }

  /** Throws the moth clear, and blows out whatever is close. */
  private gust(angle: number): void {
    const { t, moth } = this;
    moth.vx = Math.cos(angle) * t.flap.speed;
    moth.vy = Math.sin(angle) * t.flap.speed;
    moth.pullFree = Math.max(moth.pullFree, t.flap.freeTime);
    moth.flapCooldown = t.flap.cooldown;
    moth.flapAsked = 0;
    for (const c of this.candles) c.hold = 0;
    this.blowOut(t.flap.gustRadius);
  }

  /**
   * The direction out of a flame's glow. Starts from straight away, bent by the
   * keys, then turns only as far as it must to avoid ending against a wall still
   * inside the glow, or flying through a flame. A candle this flap is about to
   * blow out is no obstacle.
   */
  private escapeAngle(from: Candle, controls: Controls): number {
    const { t, moth } = this;
    const away = Math.atan2(moth.y - from.y, moth.x - from.x);
    const length = Math.max(1, Math.hypot(controls.x, controls.y));
    // The keys' share is under 1, so they bend the escape but cannot reverse it.
    const wanted = Math.atan2(
      Math.sin(away) + (controls.y / length) * 0.7,
      Math.cos(away) + (controls.x / length) * 0.7,
    );
    // How far the burst carries before pull comes back on.
    const drag = Math.max(0.1, t.moth.drag);
    const reach = (t.flap.speed / drag) * (1 - Math.exp(-drag * t.flap.freeTime));

    let best = wanted;
    let bestScore = -Infinity;
    for (let i = 0; i <= 52; i++) {
      const angle = wanted + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.12;
      const x = rebound(moth.x + Math.cos(angle) * reach, ROOM.minX, ROOM.maxX, t.moth.bounce);
      const y = rebound(moth.y + Math.sin(angle) * reach, ROOM.minY, ROOM.maxY, t.moth.bounce);
      const distance = Math.hypot(x - from.x, y - from.y);
      const burns = this.candles.some(
        (c) =>
          c.lit &&
          this.distanceTo(c) > t.flap.gustRadius &&
          distanceToPath(c, moth, { x, y }) < t.flame.touchRadius * 1.15,
      );
      if (!burns && distance > t.flame.range) return angle;
      const score = distance - (burns ? 100 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = angle;
      }
    }
    return best;
  }

  private checkTouch(): void {
    const { t, moth } = this;
    const i = this.candles.findIndex((c) => c.lit && this.distanceTo(c) < t.flame.touchRadius);
    if (i < 0) return;
    const c = this.candles[i];
    // Always towards the far wall, so a singe really does cross the room.
    const across = c.x > 0 ? -1 : 1;
    const up = moth.y >= c.y ? 1 : -1;
    moth.vx = across * t.singe.knockSpeed;
    moth.vy = up * t.singe.knockSpeed * 0.35;
    moth.stun = t.singe.stunTime;
    for (const other of this.candles) other.hold = other.pull = 0;
    this.events.push({ type: 'singed', candle: i });
  }

  private fillBliss(dt: number, stunned: boolean): void {
    const { t } = this;
    // No Bliss at the till, or its edge near a candle would be a safe place to fill up.
    const near = stunned || this.atTill ? null : this.nearestFlame();
    if (!near) {
      this.blissRate = 0;
      return;
    }
    const span = Math.max(1e-6, t.flame.range - t.flame.touchRadius);
    const closeness = Math.min(1, Math.max(0, (t.flame.range - near.distance) / span));
    this.blissRate = t.bliss.perSecond * closeness ** t.bliss.falloff;
    this.bliss = Math.min(BLISS_FULL, this.bliss + this.blissRate * dt);
  }

  private stayInRoom(bounce: number): void {
    const { moth } = this;
    const before = Math.hypot(moth.vx, moth.vy);
    let hit = false;
    if (moth.x < ROOM.minX || moth.x > ROOM.maxX) {
      moth.x = moth.x < ROOM.minX ? ROOM.minX : ROOM.maxX;
      moth.vx = -moth.vx * bounce;
      hit = true;
    }
    if (moth.y < ROOM.minY || moth.y > ROOM.maxY) {
      moth.y = moth.y < ROOM.minY ? ROOM.minY : ROOM.maxY;
      moth.vy = -moth.vy * bounce;
      hit = true;
    }
    if (hit && before > 4) this.events.push({ type: 'bounced', speed: before });
  }
}

const STILL: Controls = { x: 0, y: 0, flap: false };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Where something ends up along one axis after bouncing off a wall in its way. */
const rebound = (v: number, min: number, max: number, bounce: number) =>
  v < min ? min + (min - v) * bounce : v > max ? max - (v - max) * bounce : v;

type Point = { x: number; y: number };

/** Shortest distance from a point to the straight line between two others. */
function distanceToPath(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy || 1e-9;
  const along = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared, 0, 1);
  return Math.hypot(a.x + dx * along - p.x, a.y + dy * along - p.y);
}

function freshMoth(x: number, y: number): Moth {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    stun: 0,
    pullFree: 0,
    touchFree: 0,
    flapCooldown: 0,
    flapAsked: 0,
  };
}
