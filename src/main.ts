import './style.css';
import * as THREE from 'three';
import { ROOM, tuning } from './config';
import { World, type Controls } from './game/world';
import { Input } from './input';
import { Hud } from './ui/hud';
import { TuningPanel } from './ui/tuningPanel';
import { CandleView } from './view/candle';
import { Effects } from './view/effects';
import { MothView } from './view/moth';
import { buildShop } from './view/shop';
import { Stage } from './view/stage';

const STEP = 1 / 120;

async function start(): Promise<void> {
  // The sign is painted onto a texture, so its font has to be ready first.
  await document.fonts.load("64px 'Bowlby One'").catch(() => undefined);

  const stage = new Stage(document.getElementById('stage')!);
  const candles = Array.from({ length: ROOM.candles }, (_, i) => new CandleView(i));
  const moth = new MothView();
  const effects = new Effects();
  stage.scene.add(buildShop(), ...candles.map((c) => c.group), moth.group, effects.group);

  const input = new Input();
  // The panel loads any saved values, so it comes before the world.
  const panel = new TuningPanel({
    host: document.getElementById('panel')!,
    restart: () => restart(),
    showRanges: (on) => (effects.showRanges = on),
  });
  const world = new World(tuning);
  const hud = new Hud(() => restart());
  setUpPanelToggle();

  let previous = { x: world.moth.x, y: world.moth.y };
  let leftover = 0;
  let clock = 0;
  let sinceTrail = 0;
  let frames = 0;

  function restart(): void {
    world.reset();
    previous = { x: world.moth.x, y: world.moth.y };
    leftover = 0;
    input.touched = false;
  }

  function handleEvents(): void {
    for (const e of world.takeEvents()) {
      if (e.type === 'flap') {
        moth.flap();
        effects.blow(e.x, e.y);
      } else if (e.type === 'blownOut') {
        effects.smoke(candles[e.candle].wickPosition());
      } else if (e.type === 'relit') {
        effects.smoke(candles[e.candle].wickPosition(), 2);
      } else if (e.type === 'singed') {
        moth.singe(Math.sign(world.moth.vx));
        effects.burst(world.moth.x, world.moth.y);
      }
    }
  }

  let pendingFlap = false;

  /** Runs the rules in fixed steps, so the game plays the same at any frame rate. */
  function simulate(dt: number): void {
    leftover += dt;
    const controls: Controls = input.read();
    // Between steps, a flap waits for the next one rather than getting lost.
    pendingFlap ||= controls.flap;
    while (leftover >= STEP) {
      previous = { x: world.moth.x, y: world.moth.y };
      world.step(STEP, { ...controls, flap: pendingFlap });
      pendingFlap = false;
      leftover -= STEP;
    }
  }

  let last = performance.now();
  stage.renderer.setAnimationLoop((now: number) => {
    const frame = Math.max(0, (now - last) / 1000);
    last = now;
    const dt = Math.min(0.1, frame);
    clock += dt;

    // Without the keyboard the moth would drift into a flame by itself.
    const focused = document.hasFocus();
    if (focused && input.touched) simulate(dt);
    handleEvents();

    const blend = leftover / STEP;
    const x = THREE.MathUtils.lerp(previous.x, world.moth.x, blend);
    const y = THREE.MathUtils.lerp(previous.y, world.moth.y, blend);

    if (world.moth.stun > 0 && (sinceTrail += dt) > 0.045) {
      sinceTrail = 0;
      effects.puff(new THREE.Vector3(x, y, -0.1), new THREE.Vector3(0, 0.5, 0), 0.14, 0.7, '#5a4f55');
    }

    candles.forEach((c, i) => c.update(world.candles[i], world.moth, clock, dt));
    // The nearest candle throws the shadow people notice. The rest take turns.
    candles[nearestCandle(world)].refreshShadow();
    candles[frames++ % candles.length].refreshShadow();
    moth.update(world.moth, x, y, world.strongestPull() ?? world.nearestFlame()?.candle ?? null, clock, dt);
    effects.update(world, x, y, dt);
    hud.update(world, focused);
    panel.update(world, dt);
    stage.render(frame);
  });

  if (import.meta.env.DEV) Object.assign(window, { game: { world, tuning, stage, input } });
}

function nearestCandle({ candles, moth }: World): number {
  const distances = candles.map((c) => Math.hypot(c.x - moth.x, c.y - moth.y));
  return distances.indexOf(Math.min(...distances));
}

function setUpPanelToggle(): void {
  const button = document.getElementById('toggle')!;
  const set = (open: boolean) => {
    document.body.classList.toggle('tuning', open);
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => set(!document.body.classList.contains('tuning')));
  set(window.innerWidth >= 1200);
}

void start();
