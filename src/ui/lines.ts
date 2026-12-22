import { isPlaceholder, spoken } from '../data/lines';

export const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Writes one of the game's lines. Those still waiting for a writer are marked as such. */
export function writeLine(into: HTMLElement, line: string): void {
  into.replaceChildren(spoken(line));
  if (!isPlaceholder(line)) return;
  const mark = document.createElement('small');
  mark.className = 'todo';
  mark.textContent = 'TODO';
  into.prepend(mark, ' ');
}
