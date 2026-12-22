import { tuning } from '../config';
import type { World } from '../game/world';

/** How long it takes to press a moustache back on. */
export const PAT_TIME = 0.34;

/**
 * How the moth feels, worked out from the rules but never affecting them.
 * The moth's acting and the sound both follow this.
 */
export class Mood {
  /** 0 is composed, 1 is lost to the flame. */
  craving = 0;
  /** How much of the moustache has come unstuck, 0 to 1. */
  peel = 0;
  /** Seconds left of pressing it back on. */
  patting = 0;
  /** 0 to 1: pretending to have been working all along. */
  acting = 0;
  /** True on the frame the moustache is pressed back on. */
  patted = false;
  private awayFor = 0;

  reset(): void {
    this.craving = this.peel = this.patting = this.acting = this.awayFor = 0;
  }

  update(world: World, dt: number): void {
    this.patted = false;
    if (dt === 0) return;
    const { moth, boss, result } = world;
    const { range, touchRadius } = world.t.flame;
    const seconds = Math.max(0.1, tuning.comedy.peelTime);
    const near = moth.stun > 0 || result ? null : world.nearestFlame();
    const close = near ? Math.min(1, Math.max(0, (range - near.distance) / Math.max(0.01, range - touchRadius))) : 0;

    // Being near is tempting at once. Staying is what does the damage.
    const wanted = near ? close ** 0.5 * (0.4 + 0.6 * Math.min(1, near.candle.hold / seconds)) : 0;
    this.craving += (wanted - this.craving) * (1 - Math.exp(-(wanted > this.craving ? 3.5 : 7) * dt));

    const watched = !result && (boss.phase === 'turning' || boss.phase === 'looking');
    const act = watched && world.atTill && moth.stun === 0;
    this.acting += ((act ? 1 : 0) - this.acting) * (1 - Math.exp(-(act ? 12 : 9) * dt));

    this.awayFor = near ? 0 : this.awayFor + dt;
    if (moth.stun > 0) {
      this.peel = Math.max(this.peel, 0.75);
      this.patting = 0;
    } else if (near && !act) {
      this.peel = Math.min(1, this.peel + ((0.35 + 0.65 * close) / seconds) * dt);
      this.patting = 0;
    } else if (this.patting > 0) {
      this.patting = Math.max(0, this.patting - dt);
      if (this.patting < PAT_TIME * 0.45 && this.peel > 0) {
        this.peel = 0;
        this.patted = true;
      }
    } else if (this.peel > 0 && !result && (act || this.awayFor > 0.2)) {
      if (this.peel < 0.08) this.peel = 0;
      else this.patting = PAT_TIME;
    }
  }
}
