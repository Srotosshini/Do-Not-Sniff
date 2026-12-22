import { BLISS_FULL, tuning } from '../config';
import type { World } from '../game/world';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const inWords = (n: number) => COUNT[n] ?? String(n);
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/** Bliss, time and strikes along the top, and what is written over the shop. */
export class Hud {
  private readonly stage = get('stage');
  private readonly meter = get('meter');
  private readonly fill = get('fill');
  private readonly clock = get('clock');
  private readonly strikes = get('strikes');
  private readonly caught = get('caught');
  private readonly ready = get('ready');
  private readonly focus = get<HTMLButtonElement>('focus');
  private readonly over = get('over');
  private readonly overTitle = get('over-title');
  private readonly overText = get('over-text');
  private readonly shown = { bliss: -1, clock: '', strikes: '' };

  constructor(onNewShift: () => void) {
    get('again').addEventListener('click', onNewShift);
    this.focus.addEventListener('click', () => window.focus());
  }

  /** `started` is false until the first key of a shift. `summary` is when to show how it went. */
  update(world: World, focused: boolean, started: boolean, summary: boolean): void {
    const { result, boss } = world;
    this.focus.hidden = focused || result !== null;
    this.ready.hidden = started || !focused || result !== null;

    const percent = (world.bliss / BLISS_FULL) * 100;
    this.fill.style.transform = `scaleX(${percent / 100})`;
    this.meter.classList.toggle('filling', world.blissRate > 0 && !result && !world.paused);
    const whole = Math.floor(percent);
    if (whole !== this.shown.bliss) {
      this.shown.bliss = whole;
      this.meter.setAttribute('aria-valuenow', String(whole));
    }

    const seconds = Math.ceil(world.remaining - 1e-6);
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (clock !== this.shown.clock) {
      this.shown.clock = clock;
      this.clock.textContent = clock;
      this.clock.classList.toggle('late', seconds <= 15);
    }

    const allowed = tuning.shift.strikes;
    const strikes = `${world.strikes} of ${allowed}`;
    if (strikes !== this.shown.strikes) {
      this.shown.strikes = strikes;
      this.strikes.setAttribute('aria-label', `${strikes} strikes`);
      this.strikes.replaceChildren(
        ...Array.from({ length: allowed }, (_, i) => {
          const mark = document.createElement('i');
          mark.classList.toggle('used', i < world.strikes);
          return mark;
        }),
      );
    }

    // The room darkens at its edges when the humming stops, for anyone playing without sound.
    this.stage.classList.toggle('hushed', started && !result && boss.phase !== 'working' && boss.phase !== 'returning');
    const caught = world.paused > 0;
    this.stage.classList.toggle('struck', caught);
    if (this.caught.hidden === caught) {
      this.caught.hidden = !caught;
      this.caught.textContent = `Strike ${inWords(world.strikes)}`;
    }

    if (this.over.hidden === summary) {
      this.over.hidden = !summary;
      if (summary) this.sumUp(world);
    }
  }

  private sumUp(world: World): void {
    const left = Math.ceil(world.remaining);
    const bliss = `Bliss reached ${Math.floor(world.bliss)}%.`;
    const [title, text] = {
      bliss: ['Bliss', `Full with ${left} ${left === 1 ? 'second' : 'seconds'} to spare.`],
      strikes: [capital(`${inWords(world.strikes)} ${world.strikes === 1 ? 'strike' : 'strikes'}`), bliss],
      sunrise: ['Sunrise', bliss],
    }[world.result!];
    this.overTitle.textContent = title;
    this.overText.textContent = `${text} Sales: ${world.sales}.`;
  }
}
