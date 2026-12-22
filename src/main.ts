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
import { ShopView } from './view/shop';
import { SIGN_FONT } from './view/shopArt';
import { Stage } from './view/stage';

const STEP = 1 / 120;

async function start(): Promise<void> {
  // The sign is painted onto a texture, so its font has to be ready first.
  await document.fonts.load(`64px ${SIGN_FONT}`).catch(() => undefined);

  const stage = new Stage(document.getElementById('stage')!);
  const shop = new ShopView();
  const candles = Array.from({ length: ROOM.candles }, (_, i) => new CandleView(i));
  const moth = new MothView();
  const effects = new Effects();
  stage.scene.add(shop.group, ...candles.map((c) => c.group), moth.group, effects.group);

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

    // Small things that leave the moth and the wicks at a steady rate.
    sinceTrail += dt;
    if (sinceTrail > 0.05) {
      sinceTrail = 0;
      if (world.moth.stun > 0) effects.soot(x, y);
      else if (Math.random() < 0.25 + Math.hypot(world.moth.vx, world.moth.vy) * 0.05) effects.dust(x, y - 0.4, 1);
      world.candles.forEach((c, i) => {
        if (!c.lit && tuning.candle.relightAfter - c.relightIn < 2.4) effects.smoke(candles[i].wickPosition());
      });
    }

    candles.forEach((c, i) => c.update(world.candles[i], world.moth, clock, dt));
    // The nearest candle throws the shadow people notice. The rest take turns.
    candles[nearestCandle(world)].refreshShadow();
    candles[frames++ % candles.length].refreshShadow();
    moth.update(world.moth, x, y, world.strongestPull() ?? world.nearestFlame()?.candle ?? null, world.candles, clock, dt);
    effects.update(world, x, y, clock, dt, stage.pixelsPerUnit);
    shop.update(clock);
    hud.update(world, focused);
    panel.update(world, dt);
    stage.render(frame);
  });

  if (import.meta.env.DEV) Object.assign(window, { game: { world, tuning, stage, input, moth } });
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
}

void start();
