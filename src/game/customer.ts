import type { Tuning } from '../config';
import { between } from './boss';

/** Rings, waits, then is served or gives up. One at a time. */
export class Customer {
  waiting = false;
  /** Seconds of patience left while waiting, or until the next bell. */
  left: number;

  constructor(
    private readonly t: Tuning,
    private readonly random: () => number,
  ) {
    this.left = this.gap();
  }

  step(dt: number, clerkAtTill: boolean): 'bell' | 'sale' | 'walkedOut' | null {
    if (this.waiting && clerkAtTill) return this.leave('sale');
    this.left -= dt;
    if (this.left > 0) return null;
    if (this.waiting) return this.leave('walkedOut');
    this.waiting = true;
    this.left = this.t.customer.patience;
    return 'bell';
  }

  private leave(how: 'sale' | 'walkedOut'): 'sale' | 'walkedOut' {
    this.waiting = false;
    this.left = this.gap();
    return how;
  }

  private gap(): number {
    return between(this.t.customer.gapMin, this.t.customer.gapMax, this.random());
  }
}
