import './style.css';
import * as THREE from 'three';
import { Sound } from './audio';
import { ROOM, tuning } from './config';
import excuseLines from './data/excuses.json';
import { World, type Controls } from './game/world';
import { Input } from './input';
import { ExcuseCards } from './ui/excuses';
import { Hud } from './ui/hud';
import { Prompts } from './ui/prompts';
import { ReviewSheet } from './ui/review';
import { TuningPanel } from './ui/tuningPanel';
import { BOSS_FACE, BossView } from './view/boss';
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
/** Some people are made ill by a shaking picture. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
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
  const hud = new Hud();
  const cards = new ExcuseCards((index) => (pendingPick = index));
  const prompts = new Prompts();
  const review = new ReviewSheet(() => restart());
  setUpPanelToggle();

  let previous = { x: world.moth.x, y: world.moth.y };
  let leftover = 0;
  let clock = 0;
  let sinceTrail = 0;
  let frames = 0;
  let sinceOver = 0;
  let zoom = 1;
  let focus = { x: 0, y: 0 };
  let sighDue = false;
  let ticks = 0;
  let sneezing = false;
  let sinceBreeze = 0;
  let shiftsWorked = 0;

  function restart(): void {
    world.reset();
    shiftsWorked++;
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
      prompts.see(e);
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
        if (e.phase === 'turning' || e.phase === 'returning') sound.creak(world.t.boss.turnTime);
      } else if (e.type === 'bell') {
        till.arrive();
        sound.bell();
      } else if (e.type === 'sale') {
        till.served();
        shop.register.sale();
        effects.coins(world.t.till.x, world.t.till.y - 1.5);
        sound.sale();
      } else if (e.type === 'walkedOut') {
        till.walkedOut();
        sound.grumble();
      } else if (e.type === 'strike') {
        sound.strike();
        sighDue = true;
        mood.peel = 1;
      } else if (e.type === 'asked') {
        sound.paper();
        ticks = 0;
      } else if (e.type === 'excuse') {
        sound.babble();
      } else if (e.type === 'scream') {
        sound.scream(world.t.excuse.scream);
      } else if (e.type === 'reply') {
        sound.mutter(e.excuse?.reply ?? excuseLines.afterScream);
      } else if (e.type === 'sneeze') {
        moth.sneeze();
        effects.blow(e.x, e.y);
        effects.spray(e.x, e.y + 0.1);
        sound.sneeze();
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
    sound.draught(0);
  });

  let pendingFlap = false;
  let pendingPick: number | undefined;

  /** Runs the rules in fixed steps, so the game plays the same at any frame rate. */
  function simulate(dt: number): void {
    leftover += dt;
    const controls: Controls = input.read();
    // Between steps, a flap waits for the next one rather than getting lost.
    pendingFlap ||= controls.flap;
    pendingPick = controls.pick ?? pendingPick;
    while (leftover >= STEP) {
      previous = { x: world.moth.x, y: world.moth.y };
      world.step(STEP, { ...controls, flap: pendingFlap, pick: pendingPick });
      pendingFlap = false;
      pendingPick = undefined;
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
    if (!running) world.updateTuning();
    handleEvents();

    // A strike freezes the picture: no time passes for anything in it until the moth
    // has said something, or failed to.
    const { freeze, t } = world;
    const still = freeze?.moment === 'caught' || freeze?.moment === 'asking';
    const wholeFreeze = world.offered.length > 0 ? t.excuse.after + t.excuse.time : t.shift.strikePause;
    const caught = freeze && still ? freeze.sinceStrike / Math.max(0.01, wholeFreeze) : freeze || world.result === 'strikes' ? 1 : null;
    const screaming = freeze?.moment === 'screaming' ? freeze.since / t.excuse.scream : null;
    const dt = still ? 0 : step;
    clock += dt;
    if (freeze?.moment === 'asking' && running) {
      // Twice as often in the last second.
      const due = Math.floor(freeze.since * 2) + Math.max(0, Math.floor((1 - freeze.left) * 2 + 0.5));
      if (due > ticks) sound.tick();
      ticks = Math.max(ticks, due);
    }
    if (!freeze && sighDue && !world.result) {
      sighDue = false;
      sound.sigh();
    }
    mood.update(world, (running && !freeze) || world.result ? dt : 0);
    const playing = running && !world.result && !freeze;
    const humming = playing && world.boss.phase === 'working';
    if (input.touched) sound.start();
    sound.hum(humming, step);
    sound.perform(playing ? mood.craving : 0, playing && mood.acting > 0.6, step);
    if (mood.patted && playing) sound.pat();
    const wind = playing ? world.wind : 0;
    sound.draught(wind);
    if (playing && world.sneezing > 0 && !sneezing) sound.inhale(t.trouble.sneezeWarning);
    sneezing = world.sneezing > 0;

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
        if (!c.lit && t.candle.relightAfter - c.relightIn < 2.4) effects.smoke(candles[i].wickPosition());
      });
    }

    sinceBreeze += dt * wind;
    for (; sinceBreeze > 0.12; sinceBreeze -= 0.12) effects.draught(wind);

    candles.forEach((c, i) => c.update(world.candles[i], world, clock, dt));
    // The nearest candle throws the shadow people notice. The rest take turns.
    candles[nearestCandle(world)].refreshShadow();
    candles[frames++ % candles.length].refreshShadow();
    moth.update({ world, mood, x, y, time: clock, dt, step, caught, screaming });
    effects.update(world, x, y, clock, dt, stage.pixelsPerUnit);
    // Before the first key he hums on screen, but time does not pass.
    boss.update(world, humming || !input.touched, x, y, clock, dt);
    till.update(world, clock, dt);
    shop.update(clock, world.time / t.shift.length, boss.lamp);
    shop.register.update(world.result ? 0 : mood.acting, dt);
    const summary = world.result !== null && sinceOver >= SUMMARY_AT[world.result];
    hud.update(world, focused, input.touched || !shiftsWorked);
    prompts.update(world, running, (px, py) => stage.place(px, py), x, y);
    cards.update(world);
    if (review.update(world, summary)) sound.paper();
    panel.update(world, dt);
    const savouring = world.result === 'bliss' && !summary;
    const face = moth.facePosition(x, y);
    if (freeze?.moment === 'reply') {
      // Straight to his face. No reaction is expected.
      focus = BOSS_FACE;
      zoom = 2.6 + freeze.since * 0.05;
    } else if (freeze) {
      zoom = 1 + (tuning.comedy.zoom - 1) * (still ? creepIn(caught ?? 1) : 1);
      const shaken = screaming === null || calm.matches ? 0 : 0.05;
      // Up a little while the excuses are showing, so they cover the apron and not the face.
      focus = { x: face.x + Math.sin(clock * 71) * shaken, y: face.y - 0.42 * creepIn(caught ?? 1) + Math.sin(clock * 93) * shaken };
    } else if (savouring) {
      focus = face;
      zoom += (SAVOUR_ZOOM - zoom) * (1 - Math.exp(-2.6 * step));
    } else {
      zoom += (1 - zoom) * (1 - Math.exp(-14 * step));
    }
    stage.closeUp(focus.x, focus.y, zoom);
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
