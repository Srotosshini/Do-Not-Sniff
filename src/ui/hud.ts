import { BLISS_FULL } from '../config';
import type { World } from '../game/world';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** The Bliss meter and the line of text under the shop. */
export class Hud {
  private readonly meter = get('meter');
  private readonly fill = get('fill');
  private readonly keys = get('keys');
  private readonly done = get('done');
  private readonly doneText = get('done-text');
  private readonly focus = get<HTMLButtonElement>('focus');
  private shown = -1;

  constructor(onRestart: () => void) {
    get('restart').addEventListener('click', onRestart);
    this.focus.addEventListener('click', () => window.focus());
  }

  update(world: World, playing: boolean): void {
    this.focus.hidden = playing;
    const percent = (world.bliss / BLISS_FULL) * 100;
    this.fill.style.transform = `scaleX(${percent / 100})`;
    this.meter.classList.toggle('filling', world.blissRate > 0 && world.fullAt === null);
    const whole = Math.floor(percent);
    if (whole !== this.shown) {
      this.shown = whole;
      this.meter.setAttribute('aria-valuenow', String(whole));
    }
    const full = world.fullAt !== null;
    if (this.done.hidden === full) {
      this.done.hidden = !full;
      this.keys.hidden = full;
      if (full) this.doneText.textContent = `Bliss full in ${world.fullAt!.toFixed(1)} seconds.`;
    }
  }
}
