import type { Controls } from './game/world';

const MOVES: Record<string, [number, number]> = {
  KeyW: [0, 1],
  KeyA: [-1, 0],
  KeyS: [0, -1],
  KeyD: [1, 0],
};

/** The same keys answer the boss: left, middle, right. */
const PICKS: Record<string, number> = { KeyA: 0, KeyW: 1, KeyS: 1, KeyD: 2 };

/** WASD to fly, Space to flap. Nothing else. Uses key positions, so it works on any layout. */
export class Input {
  /** True once any game key has been pressed. */
  touched = false;
  private readonly held = new Set<string>();
  private flapPressed = false;
  private picked: number | undefined;

  constructor() {
    // Capture, because the tuning panel keeps key presses to itself.
    window.addEventListener('keydown', (e) => this.down(e), true);
    window.addEventListener('keyup', (e) => this.held.delete(e.code), true);
    window.addEventListener('blur', () => this.held.clear());
  }

  private down(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!(e.code in MOVES) && e.code !== 'Space') return;
    e.preventDefault();
    e.stopPropagation();
    // Hand the keyboard back to the moth after a slider or button was used.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.touched = true;
    if (e.code === 'Space') {
      if (!e.repeat) this.flapPressed = true;
    } else {
      this.held.add(e.code);
      // A key held since before he asked is not an answer.
      if (!e.repeat) this.picked = PICKS[e.code];
    }
  }

  /** Reads the controls. A flap or a pick is handed over once per press. */
  read(): Controls {
    let x = 0;
    let y = 0;
    for (const code of this.held) {
      x += MOVES[code][0];
      y += MOVES[code][1];
    }
    const flap = this.flapPressed;
    const pick = this.picked;
    this.flapPressed = false;
    this.picked = undefined;
    return { x, y, flap, pick };
  }
}
