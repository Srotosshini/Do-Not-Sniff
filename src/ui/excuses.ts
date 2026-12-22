import data from '../data/excuses.json';
import type { World } from '../game/world';
import { get, writeLine } from './lines';

/** Left, middle, right, as on the keyboard. */
const KEYS = ['A', 'W', 'D'];

/** The three excuses and their timer, what the boss says to them, and what they have led to. */
export class ExcuseCards {
  private readonly asking = get('asking');
  private readonly question = get('question');
  private readonly timer = get('timer');
  private readonly cards = get('cards');
  private readonly reply = get('reply');
  private readonly replyLine = get('reply-line');
  private readonly outcome = get('reply-outcome');
  private readonly troubles = get('troubles');
  private shown: string | null = null;
  private listed = 0;

  constructor(private readonly pick: (index: number) => void) {}

  update(world: World): void {
    const { freeze, given } = world;
    const moment = freeze?.moment ?? null;
    if (freeze && moment === 'asking') this.timer.style.transform = `scaleX(${Math.max(0, freeze.left / world.t.excuse.time)})`;
    if (given.length !== this.listed) {
      this.listed = given.length;
      this.troubles.replaceChildren(
        ...given.map((e) => {
          const item = document.createElement('li');
          item.textContent = e.complication.label;
          return item;
        }),
      );
    }
    if (moment === this.shown) return;
    this.shown = moment;

    this.asking.hidden = moment !== 'asking';
    this.reply.hidden = moment !== 'reply';
    if (moment === 'asking') {
      writeLine(this.question, data.asking[Math.min(world.strikes, data.asking.length) - 1]);
      this.cards.replaceChildren(...world.offered.map((e, i) => this.card(e.line, i)));
    } else if (freeze && moment === 'reply') {
      writeLine(this.replyLine, freeze.answer?.reply ?? data.afterScream);
      this.outcome.textContent = freeze.answer ? `From now on: ${freeze.answer.complication.label}` : '';
    }
  }

  private card(line: string, i: number): HTMLElement {
    const button = document.createElement('button');
    button.type = 'button';
    const key = document.createElement('kbd');
    key.textContent = KEYS[i];
    const words = document.createElement('span');
    writeLine(words, line);
    button.append(key, words);
    button.addEventListener('click', () => this.pick(i));
    return button;
  }
}
