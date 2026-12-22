import data from '../data/review.json';
import type { World } from './world';

export interface Review {
  outcome: string;
  rows: { label: string; value: string; remark: string }[];
  verdict: string;
  /** Which candle it spent longest with, or null if none. */
  favourite: number | null;
}

/** Remarks go up to a number. The last one has no limit. */
type Remark = { upTo?: number; line: string };

const remarkOn = (about: keyof typeof data.remarks, amount: number): string =>
  (data.remarks[about] as Remark[]).find((r) => r.upTo === undefined || amount <= r.upTo)?.line ?? '';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The boss's view of the shift. He has never noticed the Bliss meter. */
export function writeReview(world: World): Review {
  const { candles, sales, bells, strikes, blownOut, remaining } = world;
  const longest = Math.max(...candles.map((c) => c.stared));
  const seconds = Math.round(longest);
  // Flying past does not count as a preference.
  const favourite = seconds > 0 ? candles.findIndex((c) => c.stared === longest) : null;
  const result = world.result ?? 'sunrise';
  return {
    outcome: {
      bliss: `Bliss, with ${count(Math.ceil(remaining), 'second', 'seconds')} to spare`,
      strikes: `${count(strikes, 'strike', 'strikes')}, with Bliss at ${Math.floor(world.bliss)}%`,
      sunrise: `Sunrise, with Bliss at ${Math.floor(world.bliss)}%`,
    }[result],
    rows: [
      { label: 'Sales', value: `${sales} of ${count(bells, 'customer', 'customers')}`, remark: remarkOn('sales', sales) },
      { label: 'Strikes', value: String(strikes), remark: remarkOn('strikes', strikes) },
      {
        label: 'Favourite candle',
        value: favourite === null ? 'None' : data.candles[favourite],
        remark: remarkOn('favourite', favourite === null ? 0 : favourite + 1),
      },
      { label: 'Time spent staring at it', value: count(seconds, 'second', 'seconds'), remark: remarkOn('staring', seconds) },
      { label: 'Candles blown out', value: String(blownOut), remark: remarkOn('blownOut', blownOut) },
    ],
    verdict: data.verdict[result],
    favourite,
  };
}
