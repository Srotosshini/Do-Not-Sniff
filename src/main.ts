import './style.css';
import * as THREE from 'three';
import { Sound } from './audio';
import { ROOM, tuning } from './config';
import { World, type Controls } from './game/world';
import { Input } from './input';
import { Hud } from './ui/hud';
import { TuningPanel } from './ui/tuningPanel';
import { BossView } from './view/boss';
import { CandleView } from './view/candle';
import { Effects } from './view/effects';
import { Mood } from './view/mood';
import { MothView } from './view/moth';
import { ShopView } from './view/shop';
import { SIGN_FONT } from './view/shopArt';
import { Stage } from './view/stage';
import { TillView } from './view/till';

const STEP = 1 / 120;
/** Space starts a new shift, but not with the flap that was meant for the last one. */
const RESTART_AFTER = 0.9;
/** A moment to enjoy a full meter before being told about it. */
const SAVOUR = 1.7;
const SAVOUR_ZOOM = 2.3;
const SUMMARY_AT = { bliss: SAVOUR, strikes: 0, sunrise: 0 };

async function start(): Promise<void> {
  // The sign is painted onto a texture, so its font has to be ready first.
  await document.fonts.load(`64px ${SIGN_FONT}`).catch(() => undefined);

  const stage = new Stage(document.getElementById('stage')!);
  const shop = new ShopView();
  const candles = Array.from({ length: ROOM.candles }, (_, i) => new CandleView(i));
  const mood = new Mood();
  const moth = new MothView();
  const boss = new BossView();
  const till = new TillView();
  const effects = new Effects();
  stage.scene.add(shop.group, ...candles.map((c) => c.group), boss.group, till.group, moth.group, moth.notes.group, effects.group);

  const sound = new Sound();
  setUpSoundButton(sound);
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
  let sinceOver = 0;
  let zoom = 1;
  let sighDue = false;

  function restart(): void {
    world.reset();
    previous = { x: world.moth.x, y: world.moth.y };
    leftover = 0;
    sinceOver = 0;
    input.touched = false;
    till.reset();
    mood.reset();
    sighDue = false;
    zoom = 1;
    shop.register.reset();
  }

  function handleEvents(): void {
    for (const e of world.takeEvents()) {
      if (e.type === 'flap') {
        moth.flap();
        effects.blow(e.x, e.y);
        sound.flap();
      } else if (e.type === 'singed') {
        moth.singe(Math.sign(world.moth.vx));
        effects.burst(world.moth.x, world.moth.y);
        sound.singe();
      } else if (e.type === 'blownOut') {
        sound.puff();
      } else if (e.type === 'relit') {
        sound.relight();
      } else if (e.type === 'bounced') {
        sound.bump(e.speed);
      } else if (e.type === 'boss') {
        if (e.phase === 'turning') sound.creak(tuning.boss.turnTime);
        if (e.phase === 'returning' && world.paused === 0) sound.creak(tuning.boss.turnTime);
      } else if (e.type === 'bell') {
        till.arrive();
        sound.bell();
      } else if (e.type === 'sale') {
        till.served();
        shop.register.sale();
        effects.coins(tuning.till.x, tuning.till.y - 1.5);
        sound.sale();
      } else if (e.type === 'walkedOut') {
        till.walkedOut();
        sound.grumble();
      } else if (e.type === 'strike') {
        sound.strike();
        sighDue = true;
      } else if (e.type === 'over') {
        sound.over(e.result);
      }
    }
  }

  // A hidden page stops drawing, which would leave him stuck on one note.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    sound.hum(false, 0);
    sound.perform(0, false, 0);
  });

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
    const step = Math.min(0.1, frame);

    // Without the keyboard the moth would drift into a flame by itself.
    const focused = document.hasFocus();
    const running = focused && input.touched;
    if (world.result) {
      sinceOver += step;
      const { flap } = input.read();
      if (flap && sinceOver > SUMMARY_AT[world.result] + RESTART_AFTER) restart();
    } else if (running) simulate(step);
    handleEvents();

    // A strike freezes the picture: from here on, no time passes for anything in it.
    const caught = world.paused > 0 ? 1 - world.paused / Math.max(0.01, tuning.shift.strikePause) : null;
    const dt = caught === null ? step : 0;
    clock += dt;
    if (caught === null && sighDue && !world.result) {
      sighDue = false;
      sound.sigh();
    }
    mood.update(world, running || world.result ? dt : 0);
    const humming = running && !world.result && !world.paused && world.boss.phase === 'working';
    if (input.touched) sound.start();
    sound.hum(humming, step);
    const audible = running && !world.result && caught === null;
    sound.perform(audible ? mood.craving : 0, audible && mood.acting > 0.6, step);
    if (mood.patted && audible) sound.pat();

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
    moth.update({ world, mood, x, y, time: clock, dt, step, caught });
    effects.update(world, x, y, clock, dt, stage.pixelsPerUnit);
    // Before the first key he hums on screen, but time does not pass.
    boss.update(world, humming || !input.touched, x, y, clock, dt);
    till.update(world, clock, dt);
    shop.update(clock, world.time / tuning.shift.length, boss.lamp);
    shop.register.update(world.result ? 0 : mood.acting, dt);
    const summary = world.result !== null && sinceOver >= SUMMARY_AT[world.result];
    hud.update(world, focused, input.touched, summary);
    panel.update(world, dt);
    const savouring = world.result === 'bliss' && !summary;
    if (caught !== null) zoom = 1 + (tuning.comedy.zoom - 1) * creepIn(caught);
    else zoom += savouring ? (SAVOUR_ZOOM - zoom) * (1 - Math.exp(-2.6 * step)) : (1 - zoom) * (1 - Math.exp(-14 * step));
    const face = moth.facePosition(x, y);
    stage.closeUp(face.x, face.y, zoom);
    stage.render(frame);
  });

  if (import.meta.env.DEV) Object.assign(window, { game: { world, tuning, stage, input, moth, mood, boss, till, sound } });
}

/** A jolt at the moment of capture, then a long, slow push in. */
function creepIn(share: number): number {
  return 0.16 * (1 - (1 - Math.min(1, share * 9)) ** 3) + 0.84 * THREE.MathUtils.smootherstep(share, 0.04, 0.92);
}

function nearestCandle({ candles, moth }: World): number {
  const distances = candles.map((c) => Math.hypot(c.x - moth.x, c.y - moth.y));
  return distances.indexOf(Math.min(...distances));
}

function setUpSoundButton(sound: Sound): void {
  const button = document.getElementById('sound')!;
  const show = () => (button.textContent = sound.muted ? 'Sound off' : 'Sound on');
  button.addEventListener('click', () => {
    sound.muted = !sound.muted;
    show();
  });
  show();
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
