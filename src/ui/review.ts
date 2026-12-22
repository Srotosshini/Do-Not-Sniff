import { writeReview } from '../game/review';
import type { World } from '../game/world';
import { get, writeLine } from './lines';

/** One page about how the shift went, from someone who will have to file it. */
export class ReviewSheet {
  private readonly over = get('over');
  private readonly outcome = get('outcome');
  private readonly rows = get('rows');
  private readonly verdict = get('verdict');

  constructor(onNewShift: () => void) {
    get('again').addEventListener('click', onNewShift);
  }

  /** Returns true when it has just been handed over. */
  update(world: World, showing: boolean): boolean {
    if (this.over.hidden !== showing) return false;
    this.over.hidden = !showing;
    if (!showing) return false;

    const review = writeReview(world);
    this.outcome.textContent = review.outcome;
    writeLine(this.verdict, review.verdict);
    this.rows.replaceChildren(
      ...review.rows.map(({ label, value, remark }, i) => {
        const row = document.createElement('div');
        const [term, amount, comment] = ['dt', 'dd', 'dd'].map((tag) => document.createElement(tag));
        term.textContent = label;
        amount.textContent = value;
        comment.className = 'hand';
        writeLine(comment, remark);
        // A sketch of the shop, so nobody has to work out which candle is meant.
        if (i === 2 && review.favourite !== null) amount.append(sketch(world, review.favourite));
        row.append(term, amount, comment);
        return row;
      }),
    );
    return true;
  }
}

function sketch({ candles }: World, favourite: number): SVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '-7.2 -9 14.4 8.6');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = candles
    .map(({ x, y }, i) => {
      const lit = i === favourite;
      return `<g transform="translate(${x} ${-y})" class="${lit ? 'lit' : ''}"><path class="wax" d="M-0.62 0 H0.62 V1.9 H-0.62 Z"/>${
        lit ? '<path class="flame" d="M0 -2.6 C1.1 -1.3 0.9 -0.25 0 -0.25 C-0.9 -0.25 -1.1 -1.3 0 -2.6 Z"/>' : ''
      }</g>`;
    })
    .join('');
  return svg;
}
