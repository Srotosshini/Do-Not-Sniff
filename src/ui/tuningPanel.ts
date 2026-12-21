import GUI, { type Controller } from 'lil-gui';
import { GROUP_LABELS, SPEC, defaultTuning, tuning, type Tuning } from '../config';
import type { World } from '../game/world';

const STORAGE_KEY = 'do-not-sniff:tuning';
const OPEN_AT_FIRST = new Set(['bliss', 'pull', 'flap']);

type Group = keyof Tuning;
type Loose = Record<string, Record<string, number>>;

/** Only the values that differ from config.ts. */
function changes(): Loose {
  const defaults = defaultTuning() as Loose;
  const out: Loose = {};
  for (const [group, values] of Object.entries(tuning as Loose))
    for (const [key, value] of Object.entries(values))
      if (value !== defaults[group][key]) (out[group] ??= {})[key] = value;
  return out;
}

function save(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(changes()));
  } catch {
    // Private windows may refuse. The sliders still work for this visit.
  }
}

function load(): void {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Loose;
    for (const [group, values] of Object.entries(saved))
      for (const [key, value] of Object.entries(values)) {
        const slider = (SPEC as Record<string, Record<string, { min: number; max: number }>>)[group]?.[key];
        if (!slider || typeof value !== 'number' || !Number.isFinite(value)) continue;
        (tuning as Loose)[group][key] = Math.min(slider.max, Math.max(slider.min, value));
      }
  } catch {
    // Unreadable values are ignored in favour of the defaults.
  }
}

interface Options {
  host: HTMLElement;
  restart: () => void;
  showRanges: (on: boolean) => void;
}

/** One slider per value in config.ts, plus live readouts of what the values are doing. */
export class TuningPanel {
  private readonly controllers: { controller: Controller; group: string; key: string }[] = [];
  private readonly rows: Record<'pull' | 'near' | 'rate' | 'clock', HTMLElement>;
  private readonly bar: HTMLElement;
  private sinceUpdate = 1;

  constructor({ host, restart, showRanges }: Options) {
    load();

    const live = document.createElement('div');
    live.className = 'live';
    live.innerHTML = `
      <div class="live-bar" title="At the mark, the flame is as strong as the wings. Past it, only a flap gets out."><i></i></div>
      <dl>
        <dt>Pull, as share of wing power</dt><dd data-row="pull"></dd>
        <dt>Time near this flame</dt><dd data-row="near"></dd>
        <dt>Bliss per second</dt><dd data-row="rate"></dd>
        <dt>Time flying</dt><dd data-row="clock"></dd>
      </dl>`;
    host.append(live);
    this.bar = live.querySelector('i')!;
    const row = (name: string) => live.querySelector<HTMLElement>(`[data-row="${name}"]`)!;
    this.rows = { pull: row('pull'), near: row('near'), rate: row('rate'), clock: row('clock') };

    const gui = new GUI({ container: host, title: 'Tuning', width: 300 });
    const view = { ranges: false };
    const actions = {
      restart,
      copy: () => void this.copy(host, copyButton),
      defaults: () => {
        const defaults = defaultTuning() as Loose;
        for (const { controller, group, key } of this.controllers) controller.setValue(defaults[group][key]);
      },
    };
    gui.add(actions, 'restart').name('Start over');
    gui.add(view, 'ranges').name('Show ranges').onChange(showRanges);
    const copyButton = gui.add(actions, 'copy').name('Copy my changes');
    gui.add(actions, 'defaults').name('Back to defaults');

    const defaults = defaultTuning() as Loose;
    for (const [group, sliders] of Object.entries(SPEC)) {
      const folder = gui.addFolder(GROUP_LABELS[group as Group]);
      if (!OPEN_AT_FIRST.has(group)) folder.close();
      for (const [key, slider] of Object.entries(sliders)) {
        const controller = folder.add((tuning as Loose)[group], key, slider.min, slider.max, slider.step).name(slider.label);
        if (slider.hint) controller.domElement.title = slider.hint;
        const mark = () =>
          controller.domElement.classList.toggle('changed', (tuning as Loose)[group][key] !== defaults[group][key]);
        controller.onChange(() => {
          mark();
          save();
        });
        mark();
        this.controllers.push({ controller, group, key });
      }
    }
  }

  private async copy(host: HTMLElement, button: Controller): Promise<void> {
    const changed = changes();
    if (Object.keys(changed).length === 0) {
      flash(button, 'Nothing changed yet');
      return;
    }
    const text = JSON.stringify(changed, null, 2);
    host.querySelector('textarea')?.remove();
    try {
      await navigator.clipboard.writeText(text);
      flash(button, 'Copied');
    } catch {
      const area = document.createElement('textarea');
      area.readOnly = true;
      area.value = text;
      area.setAttribute('aria-label', 'Changed values');
      host.prepend(area);
      area.select();
      flash(button, 'Copy it from the box above');
    }
  }

  update(world: World, dt: number): void {
    this.sinceUpdate += dt;
    if (this.sinceUpdate < 0.08) return;
    this.sinceUpdate = 0;
    const holder = world.strongestPull();
    const share = holder ? holder.pull / Math.max(0.01, tuning.moth.thrust) : 0;
    // The bar runs to 200%, with the mark at 100%.
    this.bar.style.transform = `scaleX(${Math.min(1, share / 2)})`;
    this.bar.classList.toggle('losing', share >= 1);
    this.rows.pull.textContent = `${Math.round(share * 100)}%`;
    this.rows.near.textContent = `${(holder?.hold ?? 0).toFixed(1)} s`;
    this.rows.rate.textContent = world.blissRate.toFixed(1);
    this.rows.clock.textContent = `${world.time.toFixed(1)} s`;
  }
}

function flash(button: Controller, text: string): void {
  button.name(text);
  setTimeout(() => button.name('Copy my changes'), 1600);
}
