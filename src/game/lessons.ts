import type { GameEvent, World } from './world';

/** What a new player still has to find out. Each is dropped for good once they have done it. */
export type Lesson = 'glow' | 'flap' | 'hush' | 'bell';

const ENOUGH_BLISS = 5;
/** Share of the moth's own strength at which a flame starts to win. */
const LOSING = 0.6;

/** Decides which prompts a new player needs right now. Never says anything twice to someone who knows. */
export class Lessons {
  readonly learned = new Set<Lesson>();
  private pulled = false;
  private cameBack = false;
  private struck = false;

  /** Watches what the player does. Call with each event, before `now`. */
  see(event: GameEvent): void {
    if (event.type === 'flap' && this.pulled) this.learned.add('flap');
    if (event.type === 'sale') this.learned.add('bell');
    if (event.type === 'strike') this.struck = true;
    if (event.type !== 'boss') return;
    if (event.phase === 'quiet') this.cameBack = this.struck = false;
    // He looked and saw nothing wrong, and that was not luck.
    if (event.phase === 'returning' && this.cameBack && !this.struck) this.learned.add('hush');
  }

  now(world: World): { glow: boolean; flap: boolean; hush: 'go' | 'stay' | null; bell: boolean } {
    const playing = !world.result && !world.freeze;
    if (world.bliss >= ENOUGH_BLISS) this.learned.add('glow');
    if (world.watched && !world.atTill) this.cameBack = true;
    this.pulled = playing && (world.strongestPull()?.pull ?? 0) > world.t.moth.thrust * LOSING;
    const needs = (lesson: Lesson) => playing && !this.learned.has(lesson);
    const hush = needs('hush') && world.watched ? (world.atTill ? 'stay' : 'go') : null;
    return {
      glow: needs('glow') && !world.watched,
      flap: needs('flap') && this.pulled,
      hush,
      bell: needs('bell') && !hush && world.customer.waiting && !world.atTill,
    };
  }
}
