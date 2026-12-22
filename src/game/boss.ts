import type { Tuning } from '../config';

/**
 * working: humming, back turned. quiet: the hum has stopped, still turned away. It may
 * mean nothing, if he has been told that his humming is distracting.
 * turning: on his way round. looking: anyone not at the till gets a strike.
 * returning: turning back to the desk.
 */
export type BossPhase = 'working' | 'quiet' | 'turning' | 'looking' | 'returning';

const NEXT: Record<BossPhase, BossPhase> = {
  working: 'quiet',
  quiet: 'turning',
  turning: 'looking',
  looking: 'returning',
  returning: 'working',
};

export class Boss {
  phase: BossPhase = 'working';
  /** Seconds left in this phase. */
  left: number;
  /** Seconds of humming still to come after a pause that means nothing. */
  private rest = 0;

  constructor(
    private readonly t: Tuning,
    private readonly random: () => number,
  ) {
    this.left = this.hums();
  }

  /** Returns the phase he has just entered, if any. */
  step(dt: number): BossPhase | null {
    this.left -= dt;
    if (this.left > 0) return null;
    if (this.phase === 'quiet' && this.rest > 0) {
      this.phase = 'working';
      this.left = this.rest;
      this.rest = 0;
      return this.phase;
    }
    return this.enter(NEXT[this.phase]);
  }

  /** Hums on for at least this long, if he is humming at all. */
  humOn(seconds: number): void {
    if (this.phase === 'working') this.left = Math.max(this.left, seconds);
  }

  /** Something annoyed him. The hum still stops first, so the warning is always honest. */
  interrupt(): BossPhase | null {
    this.rest = 0;
    return this.phase === 'working' ? this.enter('quiet') : null;
  }

  /** He has seen enough. */
  lookAway(): BossPhase {
    return this.enter('returning');
  }

  private enter(phase: BossPhase): BossPhase {
    this.phase = phase;
    this.left = this.lasts(phase);
    return phase;
  }

  private lasts(phase: BossPhase): number {
    const { boss } = this.t;
    if (phase === 'working') return this.hums();
    if (phase === 'quiet') return boss.warning;
    if (phase === 'looking') return boss.lookTime;
    return boss.turnTime;
  }

  /** How long until he next falls silent. False alarms split a tune in two, and he turns no less often. */
  private hums(): number {
    const { workMin, workMax, falseAlarms } = this.t.boss;
    const whole = between(workMin, workMax, this.random());
    this.rest = falseAlarms > 0 && this.random() < falseAlarms ? whole * (0.35 + 0.35 * this.random()) : 0;
    return whole - this.rest;
  }
}

/** Works whichever way round the two sliders are. */
export function between(a: number, b: number, share: number): number {
  return Math.min(a, b) + Math.abs(b - a) * share;
}
