import { SPEC, type Tuning } from '../config';
import data from '../data/excuses.json';

/** A complication is nothing but changed tuning values, so new ones need no code. */
type Change = { times: number } | { set: number };

export interface Excuse {
  id: string;
  /** What the moth says. */
  line: string;
  /** What the boss says back. */
  reply: string;
  complication: {
    /** Reads after "From now on:". */
    label: string;
    /** Keys are `group.name`, as in config.ts. */
    changes: Record<string, Change>;
  };
}

export const EXCUSES = data.excuses as unknown as Excuse[];

type Loose = Record<string, Record<string, number>>;
type Sliders = Record<string, Record<string, { min: number; max: number }>>;

/** Makes `out` a copy of `base` as it stands after the given excuses, inside each slider's range. */
export function complicate(out: Tuning, base: Tuning, given: Excuse[]): void {
  for (const [group, values] of Object.entries(base)) Object.assign((out as Loose)[group], values);
  for (const { id, complication } of given)
    for (const [path, change] of Object.entries(complication.changes)) {
      const [group, key] = path.split('.');
      const slider = (SPEC as Sliders)[group]?.[key];
      if (!slider) throw new Error(`excuses.json: "${id}" changes "${path}", which is not in config.ts`);
      const value = 'set' in change ? change.set : (out as Loose)[group][key] * change.times;
      (out as Loose)[group][key] = Math.min(slider.max, Math.max(slider.min, value));
    }
}
