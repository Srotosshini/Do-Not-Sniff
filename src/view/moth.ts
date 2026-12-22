import * as THREE from 'three';
import { tuning } from '../config';
import type { World } from '../game/world';
import { PAT_TIME, type Mood } from './mood';
import * as art from './mothArt';
import { Moustache } from './moustache';
import { Notes } from './notes';
import { card, type Card } from './paint';
import { candleWarmth, puppetPart, type Part } from './puppet';
import { CAMERA_Z, lineUp } from './stage';

/** Painted size to shop size. */
const SCALE = 0.8;

const MOONLIT = new THREE.Color(0.8, 0.82, 0.96);
const CANDLELIT = new THREE.Color(1.12, 1.03, 0.9);
const SOOT = new THREE.Color(0.2, 0.16, 0.17);

/** Where the face and paws sit, before they move. */
const EYE = { x: 0.2, y: 0.29 };
const BROW_Y = 0.475;
const PAW = { x: 0.24, y: -0.13 };
const TASH = { x: -0.3, y: 0.06 };

/** Its place of work: just behind the register, on the counter's far side. */
const CLERK = { x: -6.26, y: 4.2, z: -2.25 };
/** How far below its middle the keys are, once it is there. */
const KEYS_Y = -0.74;

/** Which pair of eyes is showing. */
type Look = 'open' | 'wide' | 'shut' | 'happy';

interface Wing {
  pivot: THREE.Group;
  mesh: Part;
  rest: Float32Array;
  side: number;
  hind: boolean;
}

interface Eye {
  side: number;
  looks: Record<Look, THREE.Object3D>;
  pupil: Part;
  reflection: Part;
  glint: Part;
  pinpoint: Part;
  brow: Part;
}

/** Everything the moth needs to know to decide how to look. */
export interface Scene {
  world: World;
  mood: Mood;
  /** Where to draw it, which is between simulation steps. */
  x: number;
  y: number;
  /** Both stop during a freeze frame. */
  time: number;
  dt: number;
  /** Seconds since the last picture, frozen or not. */
  step: number;
  /** 0 to 1 through the freeze frame after a strike, or null. Stays at 1 for as long as it has reason to feel guilty. */
  caught: number | null;
  /** 0 to 1 through a scream, or null. */
  screaming: number | null;
}

/** The employee: a painted paper puppet hung in the 3D shop, and not much of an actor. */
export class MothView {
  readonly group = new THREE.Group();
  /** Notes it whistles, which stay behind when it moves. */
  readonly notes = new Notes(0.62, 0.34, '#bfe3ff');
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly wings: Wing[] = [];
  private readonly eyes: Eye[] = [];
  private readonly antennae: { mesh: THREE.Object3D; side: number }[] = [];
  private readonly feet: THREE.Object3D[] = [];
  private readonly paws: { group: THREE.Group; side: number; at: THREE.Vector2 }[] = [];
  private readonly moustache = new Moustache(20);
  private readonly mouths: Record<'whistle' | 'guilty' | 'happy' | 'scream', Part>;
  private readonly nose: Part;
  private readonly bandage: Part;
  private readonly flushes: Part[] = [];
  private readonly sweat: Part;
  /** Parts that go behind the register with it. Paws never do. */
  private readonly solid: THREE.MeshBasicMaterial[] = [];
  /** Tinted by the light but never blackened: eyes, and what is in them. */
  private readonly bright: THREE.MeshBasicMaterial[] = [];

  private beat = 0;
  private flapTime = 1;
  private soot = 0;
  private spin = 0;
  private spinSpeed = 0;
  private warmth = 0;
  private trail = 0;
  private lift = 0;
  private blinkIn = 2;
  private sigh = 1;
  private wasActing = false;
  private sneezeTime = 1;
  private behind = false;
  private readonly look = new THREE.Vector2();
  private readonly light = new THREE.Color();
  private readonly tone = new THREE.Color();

  constructor() {
    const part = ({ geometry, texture }: Card, order: number, { shadow = false, bright = false, front = false } = {}): Part => {
      // Never hidden by the ceiling, walls or foreground: the player must always see it.
      const m = puppetPart({ geometry, texture }, order, { shadow, onTop: true });
      if (bright) this.bright.push(m.material);
      if (!front) this.solid.push(m.material);
      return m;
    };
    const pair = (picture: Card, z: number, order: number, at: [number, number], parent: THREE.Group, options = {}) =>
      [1, -1].map((side) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * at[0], at[1], z);
        const m = part(picture, order, options);
        m.scale.x = side;
        pivot.add(m);
        parent.add(pivot);
        return { pivot, mesh: m, side };
      });
    const single = (picture: Card, z: number, order: number, at: [number, number], parent: THREE.Group, options = {}) => {
      const m = part(picture, order, options);
      m.position.set(at[0], at[1], z);
      parent.add(m);
      return m;
    };

    // Each side gets its own geometry, because the wings bend separately.
    const hind = card([-0.15, -0.95, 1.15, 0.3], art.hindwing, { grid: 8 });
    const fore = card([-0.15, -0.4, 1.55, 1.05], art.forewing, { grid: 10 });
    for (const [picture, z, order, at, isHind] of [
      [hind, -0.12, 10, [0.12, -0.12], true],
      [fore, -0.08, 11, [0.12, 0.08], false],
    ] as const) {
      for (const { pivot, mesh, side } of pair(picture, z, order, [at[0], at[1]], this.body, { shadow: true })) {
        mesh.geometry = mesh.geometry.clone();
        const rest = Float32Array.from(mesh.geometry.getAttribute('position').array);
        this.wings.push({ pivot, mesh, rest, side, hind: isHind });
      }
    }

    for (const { pivot } of pair(card([-0.17, -0.15, 0.17, 0.14], art.foot), -0.04, 12, [0.16, -0.56], this.body)) this.feet.push(pivot);
    single(card([-0.52, -0.55, 0.52, 0.52], art.torso), -0.02, 13, [0, -0.2], this.body, { shadow: true });
    single(card([-0.36, -0.48, 0.36, 0.06], art.apronFront), 0, 14, [0, -0.14], this.body);

    // The head turns about the neck.
    this.head.position.set(0, 0.12, 0.06);
    for (const { pivot, side } of pair(card([-0.12, -0.08, 0.7, 0.72], art.antenna), -0.01, 16, [0.14, 0.6], this.head, { shadow: true }))
      this.antennae.push({ mesh: pivot, side });
    single(card([-0.62, -0.55, 0.62, 0.62], art.head), 0, 17, [0, 0.28], this.head, { shadow: true });
    for (const { mesh } of pair(card([-0.16, -0.16, 0.16, 0.16], art.flush), 0.01, 17.5, [0.3, 0.15], this.head)) this.flushes.push(mesh);

    const picture = (reach: number, draw: Parameters<typeof card>[1]) => card([-reach, -reach, reach, reach], draw, { detail: 420 });
    const cards = {
      eye: picture(0.15, art.eye),
      pupil: picture(0.13, art.pupil),
      reflection: picture(0.09, art.reflection),
      glint: card([-0.06, -0.12, 0.11, 0.06], art.glint),
      wide: picture(0.17, art.eyeWide),
      pinpoint: picture(0.07, art.pinpoint),
      shut: card([-0.15, -0.12, 0.15, 0.08], art.eyeShut),
      happy: card([-0.15, -0.1, 0.15, 0.12], art.eyeHappy),
      brow: card([-0.1, -0.06, 0.1, 0.06], art.brow),
    };
    for (const side of [1, -1]) {
      const socket = new THREE.Group();
      socket.position.set(side * EYE.x, EYE.y, 0.02);
      const open = new THREE.Group();
      const ball = part(cards.eye, 18, { bright: true });
      ball.scale.x = side;
      const pupil = part(cards.pupil, 18.1, { bright: true });
      const reflection = part(cards.reflection, 18.2, { bright: true });
      const glint = part(cards.glint, 18.3, { bright: true });
      open.add(ball, pupil, reflection, glint);
      const wide = new THREE.Group();
      const pinpoint = part(cards.pinpoint, 18.1, { bright: true });
      wide.add(part(cards.wide, 18, { bright: true }), pinpoint);
      const shut = part(cards.shut, 18);
      const happy = part(cards.happy, 18);
      socket.add(open, wide, shut, happy);
      const brow = part(cards.brow, 19);
      brow.scale.x = side;
      this.head.add(socket, brow);
      this.eyes.push({ side, looks: { open, wide, shut, happy }, pupil, reflection, glint, pinpoint, brow });
    }
    const mouth = (draw: Parameters<typeof card>[1], y: number) => single(card([-0.16, -0.11, 0.16, 0.08], draw, { detail: 420 }), 0.03, 19, [0, y], this.head);
    this.mouths = { whistle: mouth(art.mouthWhistle, -0.075), guilty: mouth(art.mouthGuilty, -0.02), happy: mouth(art.mouthHappy, 0.0), scream: single(card([-0.17, -0.24, 0.17, 0.17], art.mouthScream, { detail: 420 }), 0.03, 19, [0, -0.02], this.head) };
    this.nose = single(card([-0.07, -0.06, 0.07, 0.06], art.nose, { detail: 420 }), 0.03, 19.5, [0, 0.155], this.head);
    this.bandage = part(card([-0.34, -0.34, 0.34, 0.34], art.bandage), 11.5);
    this.bandage.position.set(0.8, 0.34, 0.01);
    this.wings.find((w) => w.side > 0 && !w.hind)!.pivot.add(this.bandage);
    this.sweat = single(card([-0.07, -0.1, 0.07, 0.13], art.sweat), 0.04, 20.5, [-0.4, 0.4], this.head, { bright: true });

    this.solid.push(this.moustache.part.material);
    const tash = new THREE.Group();
    tash.position.set(TASH.x, TASH.y, 0.04);
    tash.add(this.moustache.part);
    this.head.add(tash);

    // Paws last, so that they can reach the face.
    for (const { pivot, side } of pair(card([-0.14, -0.14, 0.14, 0.14], art.paw), 0.1, 20.6, [PAW.x, PAW.y], this.body, { front: true }))
      this.paws.push({ group: pivot, side, at: new THREE.Vector2(side * PAW.x, PAW.y) });

    this.body.add(this.head);
    this.group.add(this.body);
  }

  flap(): void {
    this.flapTime = 0;
  }

  sneeze(): void {
    this.flapTime = this.sneezeTime = 0;
  }

  singe(direction: number): void {
    this.soot = 1;
    this.spinSpeed = -direction * 15;
  }

  /** The face, on the moth's plane, for the camera to find. */
  facePosition(x: number, y: number): { x: number; y: number } {
    return { x, y: y + 0.27 };
  }

  update(scene: Scene): void {
    const { world, mood, x, y, time, dt, caught, screaming } = scene;
    const { moth } = world;
    const loud = screaming !== null;
    const guilty = caught !== null && !loud;
    const tumbling = moth.stun > 0 && !guilty && !loud;
    const happy = world.result === 'bliss';
    const acting = guilty || loud ? 0 : mood.acting;
    const craving = guilty || loud ? 0 : mood.craving;
    this.sneezeTime = Math.min(1, this.sneezeTime + dt / 0.5);
    const inhale = guilty || loud || tumbling ? 0 : world.sneezing;
    const hurt = world.t.moth.thrust < tuning.moth.thrust * 0.98;
    const speed = Math.hypot(moth.vx, moth.vy);

    // Relief, once he has turned his back again.
    if (this.wasActing && acting < 0.5) this.sigh = 0;
    this.wasActing = acting > 0.5;
    this.sigh = Math.min(1, this.sigh + dt / 0.7);
    const slump = Math.sin(this.sigh * Math.PI) * (1 - this.sigh);

    this.place(world, x, y, acting, tumbling, time);
    this.turnBody(scene, guilty || loud, tumbling, happy, acting, craving);

    // Trembling, worse the longer it stays.
    const shake = tuning.comedy.tremble * (craving ** 2 + acting * 0.12 + (loud ? 1.6 : 0) + inhale * 0.3);
    this.body.position.set(
      (Math.sin(time * 63) + Math.sin(time * 97) * 0.6) * shake,
      (happy ? Math.sin(time * 1.6) * 0.08 : -Math.sin(this.beat - 0.4) * 0.035 * (1 - acting)) + Math.sin(time * 81) * shake * 0.6,
      0,
    );

    this.trail += (THREE.MathUtils.clamp(-moth.vx * 0.1, -0.7, 0.7) - this.trail) * (1 - Math.exp(-5 * dt));
    this.lift += (THREE.MathUtils.clamp(-moth.vy * 0.05, -0.3, 0.3) - this.lift) * (1 - Math.exp(-5 * dt));
    this.feet.forEach((foot, i) => {
      foot.position.x = (i ? -0.16 : 0.16) + this.trail * 0.09;
      foot.position.y = -0.56 + this.lift * 0.1 + Math.sin(time * 3.3 + i * 2) * 0.012;
    });

    // Slow, deep wingbeats, and one enormous one for a flap. Folded flat while at work.
    this.beat += dt * (13 + Math.min(13, speed * 1.7) + craving * 16);
    this.flapTime = Math.min(1, this.flapTime + dt / 0.42);
    const big = Math.sin(this.flapTime * Math.PI * 2) * (1 - this.flapTime);
    for (const wing of this.wings) {
      const phase = this.beat - (wing.hind ? 0.55 : 0);
      const deep = (0.5 - craving * 0.22) * (hurt && wing.side > 0 ? 0.35 : 1);
      const stroke = tumbling ? 0.55 + 0.2 * Math.sin(time * 30) : 0.42 + deep * Math.sin(phase);
      const free = this.flapTime < 1 ? 0.1 - big * 1.25 : stroke;
      const open = guilty ? 0.05 : loud ? 0.12 + 0.12 * Math.sin(time * 90) : THREE.MathUtils.lerp(free, 0.98 + Math.sin(time * 70) * 0.02, acting);
      wing.pivot.rotation.y = wing.side * open;
      const swing = tumbling ? 0.35 : big * -0.4 - 0.06 * Math.sin(phase);
      wing.pivot.rotation.z = wing.side * (guilty ? -0.12 : loud ? 0.22 : swing * (1 - acting));
      this.bend(wing, Math.cos(phase) * 0.12 * (1 - acting) + big * 0.35);
    }
    this.bandage.visible = hurt;
    const stretch = 1 + big * 0.2 + acting * 0.07 - slump * 0.32 + (loud ? 0.1 : 0) + inhale * 0.14;
    // Pressed flat behind the register, or its wings would go through the wall.
    this.body.scale.set(1 / Math.sqrt(stretch), stretch, this.behind ? 0.02 : 1);

    this.face(scene, guilty, tumbling, happy, acting, craving, inhale);
    this.movePaws(scene, guilty, tumbling, acting, craving);

    for (const { mesh, side } of this.antennae) {
      const idle = Math.sin(time * 2.4 + side) * 0.05 + this.trail * 0.35 + side * (big * 0.25 - this.lift * 0.5);
      // Towards the flame when tempted, bolt upright at work, flat back when caught.
      const tempted = -this.look.x * 0.45 * craving + Math.sin(time * 47 + side) * 0.05 * craving;
      mesh.rotation.z = guilty ? side * -0.62 : loud ? side * (0.3 + 0.12 * Math.sin(time * 70 + side)) : THREE.MathUtils.lerp(idle + tempted, side * 0.1, acting);
    }

    const whistling = acting > 0.6 && !guilty;
    this.notes.update(whistling ? { x: this.group.position.x * 0.89 + 0.35, y: CLERK.y + 0.35, drift: 0.7 } : null, dt);
    this.lightUp(world, x, y, dt);
  }

  /** In the open it is wherever the rules say. Watched at the till, it is behind the register, of course. */
  private place({ t }: World, x: number, y: number, acting: number, tumbling: boolean, time: number): void {
    const bob = tumbling ? 0 : Math.sin(time * 2.1) * 0.06 * (1 - acting);
    // If the till has been moved with the sliders there is no register there to stand behind.
    const settled = Math.hypot(t.till.x - CLERK.x, t.till.y - CLERK.y) < 1 ? acting : 0;
    const seenX = THREE.MathUtils.lerp(x, CLERK.x, settled);
    const seenY = THREE.MathUtils.lerp(y + bob, CLERK.y, settled);
    this.behind = settled > 0.6;
    const z = this.behind ? CLERK.z : 0;
    this.group.position.copy(lineUp(seenX, seenY, z));
    this.group.scale.setScalar((SCALE * (CAMERA_Z - z)) / CAMERA_Z);
    for (const m of this.solid) m.depthTest = this.behind;
  }

  private turnBody({ world, dt }: Scene, still: boolean, tumbling: boolean, happy: boolean, acting: number, craving: number): void {
    const { moth } = world;
    // Tumble while stunned, then settle upright by the shortest way round.
    if (tumbling) {
      this.spin += this.spinSpeed * dt;
      this.spinSpeed *= Math.exp(-0.9 * dt);
    } else {
      this.spin = Math.atan2(Math.sin(this.spin), Math.cos(this.spin)) * Math.exp(-7 * dt);
    }
    if (still) {
      this.group.rotation.z = this.body.rotation.z = this.body.rotation.y = 0;
      return;
    }
    this.group.rotation.z = this.spin;
    const ease = 1 - Math.exp(-8 * dt);
    const free = tumbling || happy ? 0 : 1 - acting;
    const roll = THREE.MathUtils.clamp(-moth.vx * 0.05, -0.42, 0.42) - this.look.x * craving * 0.26;
    const yaw = THREE.MathUtils.clamp(moth.vx * 0.06, -0.45, 0.45);
    this.body.rotation.z += (roll * free - this.body.rotation.z) * ease;
    this.body.rotation.y += (yaw * free - this.body.rotation.y) * ease;
  }

  private face({ world, mood, x, y, time, dt, step, caught, screaming }: Scene, guilty: boolean, tumbling: boolean, happy: boolean, acting: number, craving: number, inhale: number): void {
    const { moth } = world;
    const loud = screaming !== null;
    const sneezing = this.sneezeTime < 0.7 || inhale > 0.4;
    const ease = 1 - Math.exp(-8 * dt);
    const lying = acting > 0.5;

    // Eyes go to whichever flame has a hold.
    const target = world.strongestPull() ?? world.nearestFlame()?.candle;
    let lookX = THREE.MathUtils.clamp(moth.vx * 0.12, -1, 1);
    let lookY = THREE.MathUtils.clamp(moth.vy * 0.12, -1, 1);
    if (target) {
      const d = Math.hypot(target.x - x, target.y - y) || 1;
      lookX = (target.x - x) / d;
      lookY = (target.y - y) / d;
    }
    if (lying || happy || loud) lookX = lookY = 0;
    this.look.x += (lookX - this.look.x) * ease;
    this.look.y += (lookY - this.look.y) * ease;

    this.blinkIn -= dt;
    if (this.blinkIn < -0.13) this.blinkIn = 1.6 + Math.random() * 3.2;
    // Nobody blinks at a flame like that.
    const blinking = this.blinkIn < 0 && craving < 0.35;
    const showing: Look = guilty || lying || loud ? 'wide' : happy ? 'happy' : tumbling || blinking || sneezing || this.sigh < 0.55 ? 'shut' : 'open';

    // Lying: a glance at the ceiling, a glance at him, back to the ceiling.
    const glance = Math.sin(time * 2.6) > 0.72;
    let pinX = glance ? 0.062 : -0.034;
    let pinY = glance ? -0.008 : 0.055;
    if (loud) pinX = pinY = 0;
    else if (caught !== null) {
      // First straight at the camera, then, slowly, round to the boss.
      pinX = 0.066 * THREE.MathUtils.smoothstep(caught, 0.42, 0.66);
      pinY = -0.004;
    }

    const wideOpen = 1 + (tuning.comedy.pupils - 1) * craving;
    for (const eye of this.eyes) {
      const { side, looks, pupil, reflection, glint, pinpoint, brow } = eye;
      for (const name of Object.keys(looks) as Look[]) looks[name].visible = name === showing;
      looks.open.scale.setScalar(wideOpen);
      looks.wide.scale.setScalar(loud ? 1.22 : 1);
      looks.open.position.set(this.look.x * 0.035, this.look.y * 0.025, 0);
      pupil.scale.setScalar(0.45 + 0.55 * Math.min(1, craving * 1.5));
      pupil.material.opacity = Math.min(1, craving * 3);
      reflection.material.opacity = THREE.MathUtils.smoothstep(craving, 0.25, 0.6);
      reflection.position.set(0.03 + this.look.x * 0.03, -0.026 + this.look.y * 0.02, 0);
      glint.position.set(-0.034 + this.look.x * 0.02, 0.04 + this.look.y * 0.016, 0);
      pinpoint.position.set(pinX, pinY, 0);
      const worry = loud ? 1.6 : guilty || lying ? 1 : Math.max(craving * 0.8, inhale);
      brow.position.set(side * EYE.x + this.look.x * 0.03, BROW_Y + this.look.y * 0.02 + 0.07 * worry + (wideOpen - 1) * 0.06, 0.02);
      brow.rotation.z = side * 0.3 * worry;
    }
    this.head.position.x = this.look.x * 0.03;
    // Back, back, back, and then all the way forward.
    const nod = Math.sin(this.sneezeTime * Math.PI) * (1 - this.sneezeTime);
    this.head.rotation.z = guilty || lying || loud ? 0 : -this.look.x * 0.09 + inhale * 0.16 - nod * 0.3;
    this.head.position.y = 0.12 + inhale * 0.06 - nod * 0.22 + (lying ? Math.sin(time * tuning.comedy.typingSpeed * Math.PI) * 0.006 : 0);

    this.mouths.whistle.visible = lying || (inhale > 0.1 && !happy);
    this.mouths.whistle.scale.setScalar(lying ? 0.85 + 0.3 * Math.abs(Math.sin(time * 9)) : 0.6 + inhale * 1.1);
    this.mouths.scream.visible = loud;
    if (screaming !== null) {
      const wide = Math.min(1, screaming * 9) * (1 - THREE.MathUtils.smoothstep(screaming, 0.88, 1));
      this.mouths.scream.scale.set(0.75 + 0.25 * wide, Math.max(0.05, wide * (1.02 + 0.07 * Math.sin(time * 55))), 1);
    }
    this.nose.visible = world.t.trouble.sneezeEvery > 0;
    this.mouths.guilty.visible = guilty;
    this.mouths.happy.visible = happy;
    for (const m of this.flushes) m.material.opacity = guilty ? 1 : Math.max(acting * 0.5, craving * 0.45);

    const damp = guilty || lying || loud;
    const run = guilty ? 0.35 : (time * 0.8) % 1;
    this.sweat.visible = damp;
    this.sweat.position.set(-0.4 - run * 0.05, 0.42 - run * run * 0.4, 0.04);
    this.sweat.material.opacity = Math.min(1, run * 6, (1 - run) * 4);

    // It picks this moment to fall off. It is the only thing still moving.
    const peel = guilty || loud ? 1 : happy ? 1 : mood.peel;
    const wind = Math.min(1, Math.hypot(moth.vx, moth.vy) / 12) + (tumbling ? 0.6 : 0);
    this.moustache.update(peel, guilty ? 0 : loud ? 1 : wind, time, step);
  }

  private movePaws({ mood, time, dt, screaming }: Scene, guilty: boolean, tumbling: boolean, acting: number, craving: number): void {
    this.paws.forEach(({ group, side, at }, i) => {
      let toX = side * PAW.x + this.trail * 0.05;
      let toY = PAW.y + Math.sin(time * 2.6 + i) * 0.01;
      let quick = 16;
      if (guilty) {
        // Held up, as if that ever helped.
        toX = side * 0.4;
        toY = 0.0;
        quick = 1e6;
      } else if (screaming !== null) {
        toX = side * 0.43;
        toY = 0.3 + 0.01 * Math.sin(time * 60 + i);
        quick = 60;
      } else if (tumbling) {
        toX = side * (PAW.x + 0.16) + this.trail * 0.05;
        toY = PAW.y + 0.12 * Math.sin(time * 22 + i * 3);
        quick = 40;
      } else if (acting > 0.5) {
        // Each keystroke lands somewhere new. None of them mean anything.
        const strokes = time * tuning.comedy.typingSpeed + i * 0.5;
        const key = Math.sin(Math.floor(strokes) * 127.1 + i * 31.7);
        toX = side * 0.26 + key * 0.17;
        toY = KEYS_Y + 0.24 * Math.abs(Math.sin(strokes * Math.PI));
        quick = 90;
      } else if (mood.patting > 0 && i === 0) {
        const press = 1 - mood.patting / PAT_TIME;
        toX = 0.14;
        toY = 0.16 + (press > 0.55 ? 0 : 0.04);
        quick = 34;
      } else if (craving > 0.3) {
        // Clasped, in longing.
        toX = THREE.MathUtils.lerp(toX, side * 0.075, Math.min(1, craving * 1.6));
        toY = THREE.MathUtils.lerp(toY, 0.0, Math.min(1, craving * 1.6));
      }
      const share = guilty ? 1 : 1 - Math.exp(-quick * dt);
      at.x += (toX - at.x) * share;
      at.y += (toY - at.y) * share;
      group.position.set(at.x, at.y, 0.1);
    });
  }

  /** Curls the wing along its length. */
  private bend({ mesh, rest }: Wing, curl: number): void {
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) position.setZ(i, -curl * rest[i * 3] ** 2);
    position.needsUpdate = true;
  }

  /** Cool in the dark, warm by a flame, black for a while after a singe. */
  private lightUp({ candles }: World, x: number, y: number, dt: number): void {
    this.warmth += (candleWarmth(candles, x, y) - this.warmth) * (1 - Math.exp(-7 * dt));
    this.soot = Math.max(0, this.soot - dt / 5);
    this.light.copy(MOONLIT).lerp(CANDLELIT, this.warmth);
    this.tone.copy(this.light).lerp(SOOT, Math.min(0.82, this.soot * 1.3));
    for (const m of this.solid) m.color.copy(this.tone);
    for (const { group } of this.paws) ((group.children[0] as Part).material).color.copy(this.tone);
    for (const m of this.bright) m.color.copy(this.light);
  }
}
