import type { GameEvent, World } from '../game/world';
import { Lessons } from '../game/lessons';
import { get } from './lines';

type Place = (x: number, y: number) => { x: number; y: number };

/** The title before the first shift, and prompts for things the player has not done yet. */
export class Prompts {
  private readonly lessons = new Lessons();
  private readonly title = get('title');
  private readonly hint = get('hint');
  private readonly press = get('press');
  private readonly note = get('note');
  private opened = false;

  see(event: GameEvent): void {
    this.lessons.see(event);
  }

  /** `place` turns a spot in the shop into pixels. The moth is at `x`, `y`. */
  update(world: World, running: boolean, place: Place, x: number, y: number): void {
    this.opened ||= running;
    this.title.classList.toggle('gone', this.opened);
    const now = this.lessons.now(world);
    say(this.hint, !running ? '' : now.flap ? 'The longer you stay, the harder it pulls.' : now.glow ? 'Fly close to a flame to fill the Bliss meter.' : '');
    this.press.hidden = !running || !now.flap;
    if (!this.press.hidden) move(this.press, place(x, y + 1.35));

    const { till } = world.t;
    const go = now.hush === 'go' || now.bell;
    say(
      this.note,
      !running ? '' : now.hush === 'go' ? 'The humming stopped. Get to the till.' : now.hush ? 'Stay here until he turns back.' : now.bell ? 'A customer. Serve them at the till.' : '',
    );
    this.note.classList.toggle('go', go);
    if (!this.note.hidden) move(this.note, place(till.x + 1.1, till.y + 0.2));
  }
}

function say(where: HTMLElement, text: string): void {
  where.hidden = text === '';
  if (text && where.textContent !== text) where.textContent = text;
}

function move(what: HTMLElement, { x, y }: { x: number; y: number }): void {
  what.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
}
