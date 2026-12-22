import type { Tuning } from '../config';

/**
 * working: humming, back turned. quiet: the hum has stopped, still turned away.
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

  constructor(
    private readonly t: Tuning,
    private readonly random: () => number,
  ) {
    this.left = this.lasts('working');
  }

  /** Returns the phase he has just entered, if any. */
  step(dt: number): BossPhase | null {
    this.left -= dt;
    return this.left > 0 ? null : this.enter(NEXT[this.phase]);
  }

  /** Something annoyed him. The hum still stops first, so the warning is always honest. */
  interrupt(): BossPhase | null {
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
    if (phase === 'working') return between(boss.workMin, boss.workMax, this.random());
    if (phase === 'quiet') return boss.warning;
    if (phase === 'looking') return boss.lookTime;
    return boss.turnTime;
  }
}

/** Works whichever way round the two sliders are. */
export function between(a: number, b: number, share: number): number {
  return Math.min(a, b) + Math.abs(b - a) * share;
}
